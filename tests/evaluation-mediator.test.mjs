import test from 'node:test';
import assert from 'node:assert/strict';
import { answerWithMediator } from '../scripts/evaluation-mediator.mjs';

const history = [
  { role: 'system', content: 'Original system.' },
  { role: 'user', content: 'La llave roja esta en B.' },
  { role: 'assistant', content: 'Entendido.' },
  { role: 'user', content: 'Donde esta?' },
];
const result = (content, finish_reason = 'stop') => ({ choices: [{ message: { content }, finish_reason }] });

test('mediator preserves original roles, history and request; generated text is never system authority', async () => {
  const before = structuredClone(history), calls = [];
  const run = await answerWithMediator(history, async options => {
    calls.push(options);
    return calls.length === 1 ? result('Indica la ubicacion de la llave roja.') : result('B');
  });
  assert.deepEqual(history, before);
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[0].messages[1].content), history.slice(1));
  assert.deepEqual(calls[1].messages.slice(0, -1), history.slice(0, -1));
  assert.equal(calls[1].messages.at(-1).role, 'user');
  assert(calls[1].messages.at(-1).content.startsWith(history.at(-1).content));
  assert.match(calls[1].messages.at(-1).content, /puede equivocarse/);
  assert.equal(run.trace.applied, true);
});

test('mediator cannot replace original input with truncated, empty, failed or oversized interpretations', async () => {
  for (const interpretation of [result('partial', 'length'), result(''), result('x'.repeat(1201)), null]) {
    const calls = [];
    const run = await answerWithMediator(history, async options => {
      calls.push(options);
      if (calls.length === 1) { if (!interpretation) throw Error('timeout'); return interpretation; }
      return result('Final');
    });
    assert.equal(run.trace.applied, false);
    assert(run.trace.rejected);
    assert.deepEqual(calls[1].messages, history);
  }
});

test('first turn avoids an extra generation and context overflow uses original messages', async () => {
  let calls = 0;
  await answerWithMediator(history.slice(0, 2), async () => { calls++; return result('Final'); });
  assert.equal(calls, 1);
  const large = history.map(m => m.role === 'assistant' ? { ...m, content: 'x'.repeat(7000) } : m);
  calls = 0;
  const run = await answerWithMediator(large, async () => { calls++; return result('Interpretation'); });
  assert.equal(calls, 2);
  assert.equal(run.trace.applied, false);
  assert.match(run.trace.rejected, /budget/);
});
