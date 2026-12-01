import test from 'node:test';
import assert from 'node:assert/strict';
import { extractCandidate } from '../scripts/prepare-spanish-candidates.mjs';

function fixture() {
  const node = (id, role, parent_id = null) => ({ message_id: id, role, parent_id, text: `Texto ${id}`, lang: 'es',
    review_result: true, rank: 0, labels: { pii: { value: 0 }, spam: { value: 0 }, lang_mismatch: { value: 0 }, quality: { value: 0.9 }, fails_task: { value: 0 } }, replies: [] });
  const root = node('root', 'prompter'), answer = node('answer', 'assistant', 'root');
  root.replies.push(answer);
  answer.replies.push(node('followup', 'prompter', 'answer'));
  answer.replies[0].replies.push(node('final', 'assistant', 'followup'));
  return { message_tree_id: 'tree', tree_state: 'ready_for_export', prompt: root };
}
test('candidate extraction preserves a whole multi-turn path and remains unapproved', () => {
  const tree = fixture(), before = structuredClone(tree), result = extractCandidate(tree);
  assert.equal(result.row.messages.length, 4);
  assert.deepEqual(result.row.messages.map(m => m.role), ['user', 'assistant', 'user', 'assistant']);
  assert.equal(result.row.reviewed, false);
  assert.deepEqual(tree, before);
});
test('duplicate roots keep the same partition regardless of source tree id', () => {
  const a = fixture(), b = fixture(); b.message_tree_id = 'another-tree'; b.prompt.text = '  TEXTO   ROOT ';
  assert.equal(extractCandidate(a).split, extractCandidate(b).split);
  assert.equal(extractCandidate(a).row.scenarioFamily, extractCandidate(b).row.scenarioFamily);
});
test('privacy flags, missing labels, synthetic replies and broken parents cannot pass', () => {
  for (const mutate of [n => { n.labels.pii.value = 1; }, n => { delete n.labels.pii; }, n => { n.synthetic = true; }, n => { n.parent_id = 'wrong'; }]) {
    const tree = fixture(); mutate(tree.prompt.replies[0]);
    assert.equal(extractCandidate(tree), null);
  }
});
