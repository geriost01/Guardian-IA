import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runtimeThreads } from '../src/runtime-threads.js';

test('non-isolated browsers always use a single worker', () => {
  for (const cores of [undefined, 1, 4, 6, 12, 64]) assert.equal(runtimeThreads(false, cores), 1);
});

test('small devices keep their existing worker limit', () => {
  for (const [cores, expected] of [[1, 1], [2, 2], [3, 3], [4, 4], [6, 4], [8, 4], [10, 4], [11, 4]]) {
    assert.equal(runtimeThreads(true, cores), expected);
  }
});

test('larger hosts use six workers without scaling to every logical CPU', () => {
  for (const cores of [12, 16, 24, 64]) assert.equal(runtimeThreads(true, cores), 6);
});

test('missing or invalid hardware hints never produce invalid worker counts', () => {
  for (const cores of [undefined, null, NaN, Infinity, 0, -1, '12']) assert.equal(runtimeThreads(true, cores), 2);
  assert.equal(runtimeThreads(true, 2.5), 2);
  assert.equal(runtimeThreads(true, 11.9), 4);
});
