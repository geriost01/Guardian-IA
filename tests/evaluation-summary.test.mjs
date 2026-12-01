import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { summarizeEvaluations } from '../scripts/evaluation-summary.mjs';

function fixture() {
  const casePath = 'cases.json';
  const caseText = JSON.stringify([{ id: 'one', turns: [{ prompt: 'Hello', criterion: 'Greeting' }] }]);
  return [{ casePath, caseText, report: { completed: '2026-10-03', sourceHashes: { [casePath]: createHash('sha256').update(caseText).digest('hex'), 'src/core.js': 'abc' }, results: [{ scenario: 'one', turn: 1, prompt: 'Hello', answer: 'Hello!', milliseconds: 100, finishReason: 'stop' }] } }];
}
const review = { method: 'Manual', scenarios: { one: { scores: [2], notes: 'Appropriate greeting' } } };

test('generated but unreviewed responses are not counted as correct', () => {
  const result = summarizeEvaluations(fixture(), { scenarios: {} });
  assert.equal(result.generated, 1);
  assert.equal(result.pass, 0);
  assert.equal(result.unreviewed, 1);
  assert.equal(result.allExecuted, true);
  assert.equal(result.semanticReviewComplete, false);
});

test('rejects altered cases, misaligned rows and incomplete completed reports', () => {
  for (const corrupt of [b => b.caseText += ' ', b => b.report.results[0].prompt = 'Changed', b => b.report.results = []]) {
    const batches = fixture();
    corrupt(batches[0]);
    assert.throws(() => summarizeEvaluations(batches, review));
  }
});

test('review must cover actual complete scenario and cannot pass truncation', () => {
  const batches = fixture();
  assert.equal(summarizeEvaluations(batches, review).pass, 1);
  assert.throws(() => summarizeEvaluations(batches, { scenarios: { one: { scores: [], notes: 'Empty' } } }));
  batches[0].report.results[0].finishReason = 'length';
  assert.throws(() => summarizeEvaluations(batches, review));
});

test('separates application variants instead of implying paired gains', () => {
  const batches = fixture();
  const second = fixture()[0];
  second.caseText = second.caseText.replace('one', 'two').replace('Hello', 'Bonjour');
  second.report.sourceHashes[second.casePath] = createHash('sha256').update(second.caseText).digest('hex');
  second.report.sourceHashes['src/core.js'] = 'def';
  Object.assign(second.report.results[0], { scenario: 'two', prompt: 'Bonjour', milliseconds: 200 });
  const result = summarizeEvaluations([...batches, second], { scenarios: {} });
  assert.equal(result.variants.length, 2);
  assert.deepEqual(result.variants.map(v => v.medianMs), [100, 200]);
});

test('compact system experiments have a distinct identity without changing legacy variants', () => {
  const batches = fixture();
  const original = summarizeEvaluations(batches, review).variants[0].variant;
  batches[0].report.systemPromptOverride = null;
  assert.equal(summarizeEvaluations(batches, review).variants[0].variant, original);
  batches[0].report.systemPromptOverride = 'Experimental shorter system';
  assert.notEqual(summarizeEvaluations(batches, review).variants[0].variant, original);
});
