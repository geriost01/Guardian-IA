import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { loadDialogueCases } from '../scripts/evaluation-cases.mjs';
import { dialogue100 } from '../scripts/dialogue-100-cases.mjs';

test('generalization evaluation has 100 new distinct prompts across 20 complete conversations', async () => {
  const cases = loadDialogueCases(await readFile(new URL('../scripts/dialogue-generalization-100-cases.json', import.meta.url), 'utf8'));
  assert.equal(cases.length, 20);
  const older = new Set(dialogue100.flatMap(s => s.turns.map(t => t.prompt)));
  const prompts = [];
  for (const scenario of cases) {
    assert.equal(scenario.turns.length, 5);
    for (const turn of scenario.turns) {
      assert.deepEqual(Object.keys(turn).sort(), ['criterion', 'prompt']);
      assert(!older.has(turn.prompt));
      prompts.push(turn.prompt);
    }
  }
  assert.equal(prompts.length, 100);
  assert.equal(new Set(prompts).size, 100);
});

test('additional case summaries cannot accidentally overwrite historical evaluation files', () => {
  const result = spawnSync(process.execPath, ['scripts/summarize-dialogue-100.mjs', '--cases-file', 'scripts/dialogue-generalization-100-cases.json'], { encoding: 'utf8', timeout: 10000, windowsHide: true });
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Additional cases require their own review and output files/);
});
