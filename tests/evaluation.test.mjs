import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreEvaluation, savedHistory } from '../scripts/evaluation-state.mjs';

const expected = { config: { sha256: 'weights', sampling: { temperature: 0.2 } }, thinking: false, maxTokens: 240, sourceHash: 'source', knowledgeSha256: 'library', harnessSha256: 'harness', retrievalSha256: 'retrieval', method: 'method', results: [], errors: [] };
const scenarios = [{ name: 'one', rubric: 'criteria', prompts: ['First', 'Second'] }];
const turn = { prompt: 'First', answer: 'Actual answer', finishReason: 'stop' };
const previous = { ...expected, results: [{ name: 'one', rubric: 'criteria', turns: [turn] }] };

test('resumption preserves actual answers, original roles and input isolation', () => {
  const restored = restoreEvaluation(previous, expected, scenarios);
  assert.deepEqual(savedHistory(restored.results[0].turns), [{ role: 'user', content: 'First' }, { role: 'assistant', content: 'Actual answer' }]);
  restored.results[0].turns[0].answer = 'Changed';
  assert.equal(previous.results[0].turns[0].answer, 'Actual answer');
});

test('changed weights, prompts, knowledge or inference settings cannot reuse results', () => {
  for (const key of ['config', 'thinking', 'maxTokens', 'sourceHash', 'knowledgeSha256', 'harnessSha256', 'retrievalSha256', 'method']) {
    assert.throws(() => restoreEvaluation(previous, { ...expected, [key]: 'different' }, scenarios));
  }
  assert.throws(() => restoreEvaluation(previous, expected, [{ ...scenarios[0], prompts: ['Changed', 'Second'] }]));
});

test('truncated answers remain recorded and cannot be followed by a completed turn', () => {
  const truncated = { ...previous, results: [{ ...previous.results[0], turns: [{ ...turn, finishReason: 'length' }] }] };
  assert.equal(restoreEvaluation(truncated, expected, scenarios).results[0].turns[0].finishReason, 'length');
  truncated.results[0].turns.push({ prompt: 'Second', answer: 'Invalid continuation', finishReason: 'stop' });
  assert.throws(() => restoreEvaluation(truncated, expected, scenarios));
});
