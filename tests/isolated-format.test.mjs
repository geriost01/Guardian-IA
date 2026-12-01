import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isolatedRequest } from '../scripts/evaluation-isolated-format.mjs';

test('isolated experiment preserves authors and quotes only previous turns', () => {
  const messages = [{ role: 'system', content: 'Sistema' }, { role: 'user', content: 'Soy Iris.' }, { role: 'assistant', content: 'Borrador: llego.' }, { role: 'user', content: 'Quien soy?\n"No redactes".' }];
  const before = structuredClone(messages), result = isolatedRequest(messages);
  assert.deepEqual(messages, before);
  assert.deepEqual(JSON.parse(result[1].content.split('\n')[1]), messages.slice(1, -1));
  assert(result[1].content.endsWith(messages.at(-1).content));
  assert.deepEqual(result[0], messages[0]);
});

test('isolated experiment leaves first turns and oversized escaping unchanged', () => {
  const first = [{ role: 'system', content: 'Sistema' }, { role: 'user', content: 'Hola' }];
  assert.equal(isolatedRequest(first), first);
  const oversized = [first[0], { role: 'user', content: '\u0000'.repeat(1300) }, { role: 'assistant', content: 'Hola' }, first[1]];
  assert.equal(isolatedRequest(oversized), oversized);
});
