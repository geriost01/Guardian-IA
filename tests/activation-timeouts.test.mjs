import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activationTimeouts } from '../src/activation-timeouts.js';

test('iPhone and touch iPad get a longer local model startup window', () => {
  assert.deepEqual(activationTimeouts({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X)' }), { gpuMs: 180_000, cpuMs: 720_000 });
  assert.deepEqual(activationTimeouts({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', platform: 'MacIntel', maxTouchPoints: 5 }), { gpuMs: 180_000, cpuMs: 720_000 });
});

test('desktop browsers keep their shorter backend recovery limits', () => {
  assert.deepEqual(activationTimeouts({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }), { gpuMs: 90_000, cpuMs: 180_000 });
});
