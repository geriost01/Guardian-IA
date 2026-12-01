import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gpuCoolingDown, rememberGpuFailure } from '../src/backend-backoff.js';

const storage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};

test('GPU failure survives a reload but expires and is scoped to the model', () => {
  const tab = storage();
  assert.equal(gpuCoolingDown(tab, 'model', 1000), false);
  rememberGpuFailure(tab, 'model', 1000);
  assert.equal(gpuCoolingDown(tab, 'model', 2000), true);
  assert.equal(gpuCoolingDown(tab, 'other-model', 2000), false);
  assert.equal(gpuCoolingDown(storage(), 'model', 2000), false);
  assert.equal(gpuCoolingDown(tab, 'model', 3601000), false);
  assert.equal(gpuCoolingDown(tab, 'model', 999), false);
});

test('missing, blocked or malformed storage never prevents inference', () => {
  for (const tab of [null, { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } }, { getItem: () => '{broken' }, { getItem: () => '{"model":"m","at":"1000"}' }]) {
    assert.equal(gpuCoolingDown(tab, 'm', 1001), false);
    assert.doesNotThrow(() => rememberGpuFailure(tab, 'm', 1000));
  }
});
