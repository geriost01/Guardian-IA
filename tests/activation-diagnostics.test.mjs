import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createActivationDiagnosticWriter } from '../src/activation-diagnostics.js';

test('activation diagnostics persist stage changes and throttle heartbeat writes', async () => {
  let now = 1_000;
  const saved = [];
  const persist = createActivationDiagnosticWriter(async value => saved.push(value), { intervalMs: 15_000, now: () => now });

  await persist({ stage: 'opening-local-model', outcome: 'running' }, { force: true });
  now += 1_000;
  await persist({ stage: 'loading-cpu', outcome: 'running', attemptElapsedSeconds: 1 }, { force: true });
  now += 1_000;
  await persist({ stage: 'loading-cpu', outcome: 'running', attemptElapsedSeconds: 2 });
  assert.equal(saved.length, 2);

  now += 15_000;
  await persist({ stage: 'loading-cpu', outcome: 'running', attemptElapsedSeconds: 17 });
  assert.equal(saved.length, 3);
  assert.equal(saved.at(-1).attemptElapsedSeconds, 17);
  assert.equal(saved.at(-1).updatedAt, new Date(now).toISOString());
});

test('a failed diagnostic write does not block a later snapshot', async () => {
  let calls = 0;
  const persist = createActivationDiagnosticWriter(async () => {
    if (++calls === 1) throw Error('storage unavailable');
  });
  await persist({ stage: 'loading-gpu', outcome: 'running' }, { force: true });
  await persist({ stage: 'failed', outcome: 'failed' }, { force: true });
  assert.equal(calls, 2);
});
