import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, utf8Size } from '../src/core.js';

test('long conversations retain a short opening without depending on Spanish identity keywords', () => {
  for (const opening of ['I am Keira, a cartographer. Keep replies in English and brief.', 'Parce, soy Dimas y reparo muebles. Mi hermana traduce cuentos. Hablemos cortico.']) {
    for (const voice of [false, true]) {
      const messages = [{ role: 'user', content: opening }, { role: 'assistant', content: 'Entendido.' }];
      for (let i = 0; i < 18; i++) messages.push({ role: 'user', content: `Cambio al asunto ${i}: explica el mecanismo, las diferencias entre materiales y como comprobar las propiedades.` }, { role: 'assistant', content: 'Explicacion del asunto. '.repeat(35) });
      messages.push({ role: 'user', content: 'Recuerdas quien habla contigo?' });
      const before = structuredClone(messages);
      const result = buildMessages({ messages }, [], { voice });
      assert(result.some(m => m.role === 'user' && m.content.includes(opening)), opening);
      assert(!result[0].content.includes(opening));
      assert.equal(result.at(-1).content, messages.at(-1).content);
      assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
      assert.deepEqual(messages, before);
    }
  }
});
