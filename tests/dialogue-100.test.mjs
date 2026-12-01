import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialogue100 } from '../scripts/dialogue-100-cases.mjs';
import { baselineReview, candidateReview } from '../scripts/dialogue-100-review.mjs';
import { spawnSync } from 'node:child_process';
import { loadDialogueCases } from '../scripts/evaluation-cases.mjs';

test('additional evaluation cases require unique authorship-independent prompts and criteria', () => {
  const valid = [{ id: 'new', turns: [{ prompt: 'Hola', criterion: 'Saludar' }] }];
  assert.deepEqual(loadDialogueCases(JSON.stringify(valid)), valid);
  for (const invalid of [[], {}, [...valid, ...valid], [{ id: 'new', turns: [] }], [{ id: 'new', turns: [{ prompt: 'Hola' }] }], [{ id: 'new', turns: [valid[0].turns[0], valid[0].turns[0]] }]]) {
    assert.throws(() => loadDialogueCases(JSON.stringify(invalid)));
  }
});

test('conversation evaluation contains 100 distinct prompts with explicit review criteria', () => {
  assert.equal(dialogue100.length, 20);
  assert.equal(new Set(dialogue100.map(s => s.id)).size, 20);
  const prompts = [];
  for (const scenario of dialogue100) {
    assert.equal(scenario.turns.length, 5);
    for (const turn of scenario.turns) {
      assert(turn.prompt.trim()); assert(turn.criterion.trim());
      prompts.push(turn.prompt);
    }
  }
  assert.equal(new Set(prompts).size, 100);
});

test('manual reviews use existing scenarios, five scored turns and explicit critiques', () => {
  for (const review of [baselineReview, candidateReview]) {
    for (const [id, decisions] of Object.entries(review)) {
      assert(dialogue100.some(s => s.id === id));
      assert.equal(decisions.length, 5);
      for (const [score, critique] of decisions) {
        assert([0, 1, 2].includes(score));
        assert.equal(typeof critique, 'string');
        assert(critique.trim());
      }
    }
  }
});

test('evaluation rejects an existing output before loading the model or starting a server', () => {
  const result = spawnSync(process.execPath, ['scripts/evaluate-100.mjs', '--output', 'scripts/dialogue-100-cases.mjs', '--limit', '1'], { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Output already exists/);
});

test('evaluation rejects conflicting and oversized experimental instructions before inference', () => {
  for (const [args, expected] of [
    [['--native', '--isolated'], /Choose only one experimental format/],
    [['--labeled', '--isolated'], /Choose only one experimental format/],
    [['--model-id', 'unknown'], /Unsupported evaluation model id/],
    [['--concise', '--prompt-file', 'scripts/evaluation-authorship-prompt.txt'], /Choose concise or prompt-file/],
    [['--prompt-file', 'scripts/dialogue-100-cases.mjs'], /Experimental instructions exceed/],
  ]) {
    const result = spawnSync(process.execPath, ['scripts/evaluate-100.mjs', ...args], { encoding: 'utf8', timeout: 10000, windowsHide: true });
    assert.equal(result.error, undefined);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, expected);
  }
});
