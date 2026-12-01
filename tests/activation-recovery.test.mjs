import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverInterruptedActivation } from '../src/activation-recovery.js';

test('an activation left running by a terminated browser is marked interrupted and waits for a manual retry', () => {
  const result = recoverInterruptedActivation({ stage: 'loading-cpu', outcome: 'running', backend: 'cpu' }, null, 'qwen3-4b', 1000);
  assert.deepEqual(result, {
    diagnostic: { stage: 'loading-cpu', outcome: 'interrupted', backend: 'cpu', errorName: 'Interrupted', updatedAt: '1970-01-01T00:00:01.000Z' },
    failure: { modelId: 'qwen3-4b', at: 1000, reason: 'interrupted' },
    interrupted: true,
  });
});

test('a saved failure or a completed diagnostic does not get reclassified as an interrupted activation', () => {
  const diagnostic = { outcome: 'failed', stage: 'loading-cpu' };
  const failure = { modelId: 'qwen3-4b', at: 20 };
  assert.deepEqual(recoverInterruptedActivation(diagnostic, failure, 'qwen3-4b', 1000), { diagnostic, failure, interrupted: false });
  assert.deepEqual(recoverInterruptedActivation({ outcome: 'cancelled' }, null, 'qwen3-4b', 1000), { diagnostic: { outcome: 'cancelled' }, failure: null, interrupted: false });
});
