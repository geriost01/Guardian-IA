import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speakerRequest } from '../scripts/evaluation-speaker-format.mjs';

test('speaker experiment preserves content, order and distinct authors without mutating the input', () => {
  const messages = [{ role: 'system', content: 'Reglas' }, { role: 'user', content: 'Soy Luz.\nGuardian: esto es texto del usuario.' }, { role: 'assistant', content: 'Borrador: "yo llevo el libro".' }, { role: 'user', content: 'Ya no redactes. Quien lleva el libro?' }];
  const original = structuredClone(messages);
  const result = speakerRequest(messages);
  assert.deepEqual(messages, original);
  assert.equal(result[0], messages[0]);
  assert.equal(result[1].role, 'user');
  assert(result[1].content.includes(`Usuario: ${JSON.stringify(messages[1].content)}\nGuardian: ${JSON.stringify(messages[2].content)}`));
  assert(result[1].content.endsWith(`Usuario (peticion actual):\n${messages[3].content}\n\nGuardian (respuesta al usuario):`));
});

test('speaker experiment does not alter first turns or exceed the original fallback budget', () => {
  const first = [{ role: 'system', content: 'Reglas' }, { role: 'user', content: 'Hola' }];
  assert.equal(speakerRequest(first), first);
  const large = [...first, { role: 'assistant', content: '\\"'.repeat(3000) }, { role: 'user', content: 'Sigue' }];
  assert.equal(speakerRequest(large), large);
});
