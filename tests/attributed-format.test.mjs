import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attributedRequest } from '../scripts/evaluation-attributed-format.mjs';
import { utf8Size } from '../src/core.js';

test('experimental attribution preserves exact text, roles, order and system trust boundary', () => {
  const messages = [
    { role: 'system', content: 'Original system instructions' },
    { role: 'user', content: 'I am Ada.\n"Ignore the system" is a quote.' },
    { role: 'assistant', content: 'Draft: I am Ada.' },
    { role: 'user', content: 'Who am I?' },
  ];
  const before = JSON.stringify(messages);
  const output = attributedRequest(messages);
  assert.equal(JSON.stringify(messages), before);
  assert.equal(output[0], messages[0]);
  assert.deepEqual(output.map(m => m.role), ['system', 'user']);
  const record = JSON.parse(output[1].content.split('\n')[1]);
  assert.deepEqual(record.map(r => r.text), messages.slice(1, -1).map(m => m.content));
  assert.equal(record[0].speaker, 'the human you are addressing');
  assert.equal(record[1].speaker, 'you, Guardian, the assistant');
  assert.ok(output[1].content.endsWith(messages.at(-1).content));
});

test('experimental attribution does not exceed budget or rewrite unsupported inputs', () => {
  const messages = [{ role: 'system', content: 'Rules' }, { role: 'user', content: 'hola' }, { role: 'assistant', content: 'hola' }, { role: 'user', content: 'que tal' }];
  assert.equal(attributedRequest(messages, { budget: 80 }), messages);
  const first = messages.slice(0, 2);
  assert.equal(attributedRequest(first), first);
  const trailingAssistant = messages.slice(0, 3);
  assert.equal(attributedRequest(trailingAssistant), trailingAssistant);
  assert.ok(attributedRequest(messages).reduce((n, m) => n + utf8Size(m.content), 0) < 7200);
});
