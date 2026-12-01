import test from 'node:test';
import assert from 'node:assert/strict';
import { auditTrainingSplits } from '../scripts/training-data-audit.mjs';

const fixture = () => Object.fromEntries(['train', 'validation', 'test'].map(split => [split, [{
  id: split, scenarioFamily: split, source: 'synthetic-test-fixture', license: 'owned', reviewed: true,
  messages: [{ role: 'user', content: `Fixture ${split}` }, { role: 'assistant', content: 'Fixture response' }],
}]]));

test('training audit is deterministic, read-only, and does not claim quality certification', () => {
  const data = fixture(), before = structuredClone(data);
  const result = auditTrainingSplits(data);
  assert.deepEqual(data, before);
  assert.deepEqual(result, auditTrainingSplits(data));
  assert.equal(result.status, 'structural-checks-passed');
  assert.match(result.limitations, /Does not certify factual quality/);
});
test('changing ids and answers cannot hide duplicate user conversations', () => {
  const data = fixture();
  data.test[0].messages[0].content = '  FIXTURE   TRAIN ';
  data.test[0].messages[1].content = 'Different answer';
  assert.throws(() => auditTrainingSplits(data), /duplicate user conversation/);
});
test('scenario families cannot cross training and final evaluation', () => {
  const data = fixture(); data.test[0].scenarioFamily = ' TRAIN ';
  assert.throws(() => auditTrainingSplits(data), /scenario family crosses/);
});
test('unreviewed or untraceable data cannot pass the structural gate', () => {
  for (const field of ['source', 'license', 'scenarioFamily', 'reviewed']) {
    const data = fixture(); delete data.train[0][field];
    assert.throws(() => auditTrainingSplits(data));
  }
});
test('invalid roles, empty splits and missing answers fail before training', () => {
  const data = fixture(); data.train[0].messages[1].role = 'user';
  assert.throws(() => auditTrainingSplits(data), /role sequence/);
  assert.throws(() => auditTrainingSplits({ ...fixture(), test: [] }), /nonempty/);
  const unfinished = fixture(); unfinished.train[0].messages.push({ role: 'user', content: 'Unanswered' });
  assert.throws(() => auditTrainingSplits(unfinished), /final assistant/);
});
