import {test} from 'node:test';
import assert from 'node:assert/strict';
import {formatBytes} from '../src/catalog.js';

test('zero downloaded bytes are not displayed as a saved kilobyte',()=>{
  assert.equal(formatBytes(0),'0 B');
  assert.equal(formatBytes(4*1024*1024),'4 MB');
  assert.equal(formatBytes(2497280736),'2.50 GB');
});
