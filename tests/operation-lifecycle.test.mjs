import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldPauseWhenHidden } from '../src/operation-lifecycle.js';

test('backgrounding pauses transfers and verification but lets model activation resume', () => {
  assert.equal(shouldPauseWhenHidden('downloading'), true);
  assert.equal(shouldPauseWhenHidden('verifying'), true);
  assert.equal(shouldPauseWhenHidden('loading'), false);
  assert.equal(shouldPauseWhenHidden('ready'), false);
  assert.equal(shouldPauseWhenHidden('idle'), false);
});
