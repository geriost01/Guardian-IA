import test from 'node:test';
import assert from 'node:assert/strict';
import { parityRequests, runNativeParity } from '../scripts/runtime-parity.mjs';

test('runtime parity uses fixed role-preserving inputs and identical greedy settings', () => {
  assert.equal(parityRequests.length, 3);
  for (const request of parityRequests) {
    assert.equal(request.temperature, 0);
    assert.equal(request.seed, 42);
    assert.equal(request.cache_prompt, false);
    assert.equal(request.max_tokens, 100);
    assert.equal(request.messages[0].role, 'system');
    assert.equal(request.messages.at(-1).role, 'user');
    assert.equal(request.chat_template_kwargs.enable_thinking, false);
  }
  const identity = parityRequests[1].messages;
  assert(identity.some(m => m.role === 'user' && m.content.includes('Soy Arturo')));
  assert(identity.some(m => m.role === 'assistant' && m.content === 'Maite, el jueves llevo mis mapas a la feria.'));
});

test('unsupported cache settings fail before starting native inference', async () => {
  await assert.rejects(runNativeParity('unused', 'unused', 'unknown'), /Unsupported parity cache type/);
});
