import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadDialogueCases } from '../scripts/evaluation-cases.mjs';

test('500-turn corpus contains 25 distinct long conversations and no repeated prompts', async () => {
  const scenarios = (await Promise.all([1, 2, 3, 4, 5].map(async n => loadDialogueCases(await readFile(new URL(`../scripts/dialogue-500-batch${n}.json`, import.meta.url), 'utf8'))))).flat();
  assert.equal(scenarios.length, 25);
  assert.equal(new Set(scenarios.map(s => s.id)).size, 25);
  assert(scenarios.every(s => s.turns.length === 20));
  const turns = scenarios.flatMap(s => s.turns);
  assert.equal(turns.length, 500);
  assert.equal(new Set(turns.map(t => t.prompt)).size, 500);
  assert(turns.every(t => t.criterion.trim() && !Object.hasOwn(t, 'answer')));
});
