import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadWithFallback, withDeadline } from '../src/model-loading.js';

const drain = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

test('cancel during GPU or CPU loading exits without falling back or waiting for timeout', async () => {
  for (const n_gpu_layers of [0, 99]) {
    const controller = new AbortController();
    let exits = 0, fallback = 0, created = 0, finish;
    const result = loadWithFallback(() => {
      created++;
      return { loadModel: () => new Promise(resolve => { finish = resolve; }), async exit() { exits++; } };
    }, new Blob(), { n_gpu_layers }, { signal: controller.signal, onFallback: () => fallback++ });
    const rejected = assert.rejects(result, { name: 'AbortError' });
    await drain(); controller.abort(); await rejected;
    assert.equal(exits, 1); assert.equal(created, 1); assert.equal(fallback, 0);
    finish(); await drain(); assert.equal(exits, 1);
  }
});

test('already cancelled loading never creates a runtime or starts a storage read', async () => {
  const signal = AbortSignal.abort();
  let operations = 0;
  await assert.rejects(loadWithFallback(() => { operations++; }, new Blob(), {}, { signal }), { name: 'AbortError' });
  await assert.rejects(withDeadline(() => { operations++; }, 1000, 'timeout', signal), { name: 'AbortError' });
  assert.equal(operations, 0);
});

test('stalled GPU initialization exits and loads the same blob in a fresh CPU runtime', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const blob = new Blob(['model']);
  const calls = []; let exits = 0, created = 0, fallback = 0;
  const result = loadWithFallback(() => {
    const id = ++created;
    return { async exit() { exits++; }, loadModel(files, params) {
      calls.push({ id, files, params });
      return id === 1 ? new Promise(() => {}) : Promise.resolve();
    } };
  }, blob, { n_gpu_layers: 99, n_ctx: 8192 }, { gpuMs: 10, onFallback: () => fallback++ });
  await drain(); t.mock.timers.tick(10); await result;
  assert.equal(exits, 1); assert.equal(fallback, 1); assert.equal(created, 2);
  assert.equal(calls[1].files[0], blob);
  assert.deepEqual(calls[1].params, { n_gpu_layers: 0, n_ctx: 8192 });
});

test('CPU timeout terminates the runtime and rejects instead of leaving loading pending', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let exits = 0; const progress = [];
  const result = loadWithFallback(() => ({ loadModel: () => new Promise(() => {}), async exit() { exits++; } }), new Blob(), { n_gpu_layers: 0 }, { cpuMs: 10, onProgress: value => progress.push(value) });
  const rejected = assert.rejects(result, { name: 'TimeoutError' });
  await drain(); t.mock.timers.tick(10); await rejected;
  assert.equal(exits, 1);
  assert.equal(progress[0].deadlineSeconds, 1);
});

test('successful initialization keeps runtime loaded and clears deadline', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let exits = 0;
  const runtime = { async loadModel() {}, async exit() { exits++; } };
  assert.equal(await loadWithFallback(() => runtime, new Blob(), { n_gpu_layers: 0 }, { cpuMs: 10 }), runtime);
  t.mock.timers.tick(100); assert.equal(exits, 0);
  await assert.rejects(withDeadline(() => { throw Error('storage'); }, 10, 'timeout'), /storage/);
});

test('an unresponsive exit cannot extend a timed-out load indefinitely', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const result = loadWithFallback(() => ({ loadModel: () => new Promise(() => {}), exit: () => new Promise(() => {}) }), new Blob(), { n_gpu_layers: 0 }, { cpuMs: 10 });
  const rejected = assert.rejects(result, { name: 'TimeoutError' });
  await drain(); t.mock.timers.tick(10); await drain(); t.mock.timers.tick(5000); await rejected;
});
