import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeGpu } from '../src/gpu-support.js';

test('WebGPU requires shader-f16, not merely an available adapter', async () => {
  for (const adapter of [{}, { features: new Set(['subgroups']) }]) {
    assert.deepEqual(await probeGpu({ requestAdapter: async () => adapter }), { usable: false, reason: 'missing-shader-f16' });
  }
  assert.deepEqual(await probeGpu({ requestAdapter: async () => ({ features: new Set(['shader-f16']) }) }), { usable: true, reason: 'supported' });
});

test('unavailable or rejected GPU probes choose CPU without throwing', async () => {
  assert.deepEqual(await probeGpu(undefined), { usable: false, reason: 'unavailable' });
  assert.deepEqual(await probeGpu({ requestAdapter: async () => null }), { usable: false, reason: 'no-adapter' });
  assert.deepEqual(await probeGpu({ requestAdapter: async () => { throw Error('denied'); } }), { usable: false, reason: 'probe-error' });
});

test('a stuck adapter probe has a deadline and late results cannot change the decision', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let resolve;
  const result = probeGpu({ requestAdapter: () => new Promise(r => { resolve = r; }) }, { timeoutMs: 10 });
  await Promise.resolve();
  t.mock.timers.tick(10);
  assert.deepEqual(await result, { usable: false, reason: 'probe-timeout' });
  resolve({ features: new Set(['shader-f16']) });
  assert.deepEqual(await result, { usable: false, reason: 'probe-timeout' });
});
