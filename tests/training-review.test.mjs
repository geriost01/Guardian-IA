import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTrainingReview, rowFingerprint } from '../scripts/apply-training-review.mjs';

const fixture = () => Object.fromEntries(['train', 'validation', 'test'].map(id => [id, [{ id,
  source: 'fixture', license: 'owned', reviewed: false, scenarioFamily: id,
  messages: [{ role: 'user', content: id }, { role: 'assistant', content: 'Answer' }],
}]]));
const review = decisions => ({ reviewer: 'test', revision: 'fixture', decisions });
test('pending and rejected candidates are never silently approved', () => {
  const data = fixture(), before = structuredClone(data);
  const result = applyTrainingReview(data, review([{ id: 'train', decision: 'reject', reason: 'Incorrect' }]));
  assert.equal(result.status, 'NOT_READY_FOR_TRAINING');
  assert.equal(result.counts.train.rejected, 1);
  assert.equal(result.counts.test.pending, 1);
  assert.deepEqual(data, before);
});
test('approval binds to exact content and passes the existing split audit', () => {
  const data = fixture();
  const decisions = Object.values(data).flat().map(row => ({ id: row.id, decision: 'approve', reason: 'Test-only review', rowSha256: rowFingerprint(row) }));
  assert.equal(applyTrainingReview(data, review(decisions)).audit.status, 'structural-checks-passed');
  data.train[0].messages[1].content = 'Changed answer';
  assert.throws(() => applyTrainingReview(data, review(decisions)), /exact candidate/);
});
test('mistyped ids or duplicate decisions cannot pass review', () => {
  assert.throws(() => applyTrainingReview(fixture(), review([{ id: 'missing', decision: 'reject', reason: 'Test' }])), /Unknown/);
  const decision = { id: 'train', decision: 'reject', reason: 'Test' };
  assert.throws(() => applyTrainingReview(fixture(), review([decision, decision])), /duplicate/);
});
