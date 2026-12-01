import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeWithGuard } from '../src/completion-guard.js';

const chunk = text => ({ choices: [{ delta: { content: text } }] });
const drain = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('normal completion preserves all chunks and does not unload the model', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const output = [];
  let exits = 0;
  await completeWithGuard({
    async *createChatCompletion() { yield chunk('Primera. '); yield chunk('Salvedad importante.'); },
    async exit() { exits++; },
  }, {}, c => output.push(c.choices[0].delta.content), { firstTokenMs: 50 });
  t.mock.timers.tick(1000);
  assert.deepEqual(output, ['Primera. ', 'Salvedad importante.']);
  assert.equal(exits, 0);
});

test('a stalled worker cannot ignore cancellation indefinitely or append late text', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const next = deferred(), controller = new AbortController(), output = [];
  let exits = 0, resets = 0;
  const result = completeWithGuard({
    async *createChatCompletion() { yield chunk('Parcial'); await next.promise; yield chunk('Tardio'); },
    async exit() { exits++; },
  }, {}, c => output.push(c.choices[0].delta.content), { signal: controller.signal, abortGraceMs: 10, onReset: () => { resets++; } });
  const rejected = assert.rejects(result, { name: 'AbortError' });
  await drain();
  controller.abort();
  t.mock.timers.tick(10);
  await rejected;
  next.resolve();
  await drain();
  assert.deepEqual(output, ['Parcial']);
  assert.equal(exits, 1);
  assert.equal(resets, 1);
});

test('cooperative cancellation keeps the loaded model', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let exits = 0;
  const controller = new AbortController();
  const result = completeWithGuard({
    createChatCompletion({ abortSignal }) {
      return new Promise((_, reject) => abortSignal.addEventListener('abort', () => reject(abortSignal.reason), { once: true }));
    },
    async exit() { exits++; },
  }, {}, () => {}, { signal: controller.signal, abortGraceMs: 10 });
  const rejected = assert.rejects(result, { name: 'AbortError' });
  controller.abort();
  await rejected;
  t.mock.timers.tick(1000);
  assert.equal(exits, 0);
});

test('stalls before stream creation and between tokens both reset the worker', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const startup of [true, false]) {
    let exits = 0;
    const never = new Promise(() => {});
    const result = completeWithGuard({
      createChatCompletion: startup ? () => never : async function* () { yield chunk('Inicio'); await never; },
      async exit() { exits++; },
    }, {}, () => {}, { firstTokenMs: 50, idleMs: 20 });
    const rejected = assert.rejects(result, { name: 'TimeoutError' });
    await drain();
    t.mock.timers.tick(startup ? 50 : 20);
    await rejected;
    assert.equal(exits, 1);
  }
});

test('empty heartbeat chunks do not postpone a stall forever', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const step = deferred();
  const result = completeWithGuard({
    async *createChatCompletion() { yield chunk(''); await step.promise; yield chunk(''); await new Promise(() => {}); },
    async exit() {},
  }, {}, () => {}, { firstTokenMs: 50 });
  const rejected = assert.rejects(result, { name: 'TimeoutError' });
  await drain();
  t.mock.timers.tick(40);
  step.resolve();
  await drain();
  t.mock.timers.tick(10);
  await rejected;
});

test('an already cancelled call never starts inference', async () => {
  const controller = new AbortController(); controller.abort();
  await assert.rejects(completeWithGuard({ createChatCompletion() { assert.fail('must not start'); } }, {}, () => {}, { signal: controller.signal }), { name: 'AbortError' });
});

test('advancing prompt processing keeps the worker alive before first text', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const first = deferred(), second = deferred();
  let exits = 0;
  const output = [];
  const result = completeWithGuard({
    async *createChatCompletion() {
      await first.promise;
      yield { choices: [], prompt_progress: { processed: 64 } };
      await second.promise;
      yield chunk('Listo');
    },
    async exit() { exits++; },
  }, {}, c => output.push(c), { firstTokenMs: 50 });
  await drain();
  t.mock.timers.tick(40); first.resolve(); await drain();
  t.mock.timers.tick(40); second.resolve(); await result;
  assert.equal(exits, 0);
  assert.equal(output.at(-1).choices[0].delta.content, 'Listo');
});

test('unchanged or invalid prompt progress cannot hide a stalled worker', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const progress of [64, 32, NaN, undefined]) {
    const step = deferred();
    const result = completeWithGuard({
      async *createChatCompletion() {
        yield { choices: [], prompt_progress: { processed: 64 } };
        await step.promise;
        yield { choices: [], prompt_progress: { processed: progress } };
        await new Promise(() => {});
      },
      async exit() {},
    }, {}, () => {}, { firstTokenMs: 50 });
    const rejected = assert.rejects(result, { name: 'TimeoutError' });
    await drain();
    t.mock.timers.tick(40); step.resolve(); await drain();
    t.mock.timers.tick(10); await rejected;
  }
});
