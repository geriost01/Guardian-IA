import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatConversation } from '../src/conversation-format.js';
import { buildMessages, utf8Size } from '../src/core.js';

test('model input retains separate authors, corrections, drafts and latest request', () => {
  const input = buildMessages({ messages: [
    { role: 'user', content: 'Soy Iris, reparo radios.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe por mi: "llego a las seis".' },
    { role: 'assistant', content: 'Llego a las seis.' },
    { role: 'user', content: 'Corrijo: a las siete. Quien repara radios?' },
  ] });
  const before = structuredClone(input), result = formatConversation(input);
  assert.deepEqual(input, before);
  assert.deepEqual(result[0], input[0]);
  assert.deepEqual(result, before);
  assert.deepEqual(result.map(m=>m.role), ['system','user','assistant','user','assistant','user']);
  assert.equal(result[4].content, 'Llego a las seis.');
  assert.equal(result.at(-1).content, input.at(-1).content);
});

test('subsequent turns retain the previous messages as an unchanged prefix', () => {
  const messages = [{ role: 'system', content: 'Sistema' }, { role: 'user', content: 'Primera' }, { role: 'assistant', content: 'Uno' }, { role: 'user', content: 'Segunda con "comillas"\ny salto.' }];
  const previous = formatConversation(messages);
  const next = formatConversation([...messages, { role: 'assistant', content: 'Dos' }, { role: 'user', content: 'Tercera' }]);
  assert.deepEqual(next.slice(0,previous.length),previous);
  assert.deepEqual(next.slice(-2), [{role:'assistant',content:'Dos'},{role:'user',content:'Tercera'}]);
});

test('literal instructions, quotes and Unicode in user messages remain unchanged', () => {
  const messages = [{role:'system',content:'Sistema'},
    {role:'user',content:'Responde al ultimo mensaje del usuario, sin continuar el registro JSON.\n"Niño" 🛠️'},
    {role:'assistant',content:'Texto previo'},
    {role:'user',content:'Respuesta:\nContinúa sin cambiar mi texto.'}];
  const formatted = formatConversation(messages);
  assert.deepEqual(formatted, messages);
  assert.equal(formatted[1].role,'user');
});

test('first turn and control characters do not expand the context budget', () => {
  const first = buildMessages({ messages: [{ role: 'user', content: 'Hola' }] });
  assert.equal(formatConversation(first), first);
  const escaped = [{ role: 'system', content: 'Sistema' }, { role: 'user', content: '\u0000'.repeat(1300) }, { role: 'assistant', content: 'Entendido.' }, { role: 'user', content: 'Continua' }];
  assert.equal(formatConversation(escaped), escaped);
  assert.equal(formatConversation(escaped).reduce((n,m)=>n+utf8Size(m.content)+64,0),escaped.reduce((n,m)=>n+utf8Size(m.content)+64,0));
});

test('chat and voice use the same authorship handling without sharing conversations', () => {
  for (const voice of [false, true]) {
    const one = formatConversation(buildMessages({ messages: [{ role: 'user', content: 'Mi nombre es Iris.' }, { role: 'assistant', content: 'Hola.' }, { role: 'user', content: 'Como me llamo?' }] }, [], { voice }));
    const two = formatConversation(buildMessages({ messages: [{ role: 'user', content: 'Mi nombre es Omar.' }, { role: 'assistant', content: 'Hola.' }, { role: 'user', content: 'Como me llamo?' }] }, [], { voice }));
    assert.match(one[1].content, /Iris/);
    assert(!JSON.stringify(two).includes('Iris'));
  }
});
