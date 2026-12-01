import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDownloadRateEstimator, formatDownloadRemaining } from '../src/download-rate.js';

test('download rate waits for real progress and estimates from recent received bytes', () => {
  const rate = createDownloadRateEstimator({ windowMs: 5000, minElapsedMs: 1200 });
  assert.equal(rate.update(0, 1000000, 0), null);
  assert.equal(rate.update(500000, 1000000, 1000), null);
  assert.deepEqual(rate.update(1000000, 3000000, 2000), {
    bytesPerSecond: 500000,
    remainingSeconds: 4,
    sampleSeconds: 2,
  });
});

test('download rate resets after resume moves back or a new attempt restarts it', () => {
  const rate = createDownloadRateEstimator({ minElapsedMs: 0 });
  rate.update(600, 1200, 1000);
  assert.equal(rate.update(0, 1200, 1001), null);
  assert.equal(rate.update(600, 1200, 1501).bytesPerSecond, 1200);
  assert.equal(rate.update(1200, 1200, 3000).remainingSeconds, 0);
});

test('download rate smooths a short speed burst instead of treating it as the sustained pace', () => {
  const rate = createDownloadRateEstimator();
  assert.equal(rate.update(0, 10_000_000, 0), null);
  assert.equal(rate.update(2_000_000, 10_000_000, 4000).bytesPerSecond, 500_000);
  const burst = rate.update(3_000_000, 10_000_000, 5000);
  assert.deepEqual(burst, { bytesPerSecond: 600_000, remainingSeconds: 12, sampleSeconds: 5 });
});

test('download rate ignores invalid snapshots and formats long estimates compactly', () => {
  const rate = createDownloadRateEstimator();
  assert.equal(rate.update(NaN, 1000, 0), null);
  assert.equal(formatDownloadRemaining(59), '59 s');
  assert.equal(formatDownloadRemaining(61), '2 min');
  assert.equal(formatDownloadRemaining(3600), '1 h');
  assert.equal(formatDownloadRemaining(3661), '1 h 2 min');
});
