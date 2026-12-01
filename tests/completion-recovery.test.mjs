import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeWithRecovery } from '../src/completion-recovery.js';

const drain = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const chunk = text => ({ choices: [{ delta: { content: text } }] });

test('GPU stall retries the same request once on CPU without duplicate output', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let resets = 0, recoveries = 0, exits = 0;
  const options = { messages: [{ role: 'user', content: 'Hola' }] }, output = [];
  const pending = completeWithRecovery({ createChatCompletion: () => new Promise(() => {}), async exit() { exits++; } }, options,
    c => output.push(c.choices[0].delta.content), {
      backend: 'gpu', gpuFirstTokenMs: 10, onReset: () => resets++,
      recover: async () => { recoveries++; return { async *createChatCompletion(request) { assert.equal(request.messages, options.messages); yield chunk('Hola'); }, async exit() { assert.fail('healthy CPU must stay loaded'); } }; },
    });
  await drain(); t.mock.timers.tick(10); await pending;
  assert.deepEqual(output, ['Hola']);
  assert.equal(resets, 1); assert.equal(recoveries, 1); assert.equal(exits, 1);
});

test('partial text, CPU timeout and user cancellation never trigger automatic replay', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const kind of ['partial', 'cpu', 'abort']) {
    const controller = new AbortController();
    const pending = completeWithRecovery({ async *createChatCompletion() { if (kind === 'partial') yield chunk('Inicio'); await new Promise(() => {}); }, async exit() {} }, {}, () => {}, {
      backend: kind === 'cpu' ? 'cpu' : 'gpu', signal: controller.signal,
      firstTokenMs: 10, gpuFirstTokenMs: 10, idleMs: 10, abortGraceMs: 10,
      recover: () => assert.fail('must not replay'),
    });
    const rejected = assert.rejects(pending, { name: kind === 'abort' ? 'AbortError' : 'TimeoutError' });
    await drain(); if (kind === 'abort') controller.abort(); t.mock.timers.tick(10); await rejected;
  }
});
