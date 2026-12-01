import { readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { dialogue100 } from './dialogue-100-cases.mjs';
import { KnowledgeIndex, normalizeEntry, buildMessages, retrievalQuery, calculate, utf8Size } from '../src/core.js';
import { mathRequest } from '../src/math-request.js';
import { solveMath } from '../src/math-core.js';
import { spanishTerms } from '../src/search-spanish.js';
import { formatConversation } from '../src/conversation-format.js';

const { values } = parseArgs({ options: { output: { type: 'string', default: '.local/reference-input-impact-20261002.json' } } });
const output = values.output;
try { await access(output); throw Error('Audit output already exists'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const original = JSON.parse(await readFile('.local/dialogue-100-baseline.json', 'utf8'));
const knowledge = await readFile('dist/knowledge/base.json', 'utf8');
const index = new KnowledgeIndex(JSON.parse(knowledge).map(e => normalizeEntry(e, e.source || 'Base local')), { tokenize: spanishTerms, expandKeywordsOnly: true });
const rows = [];
for (const scenario of dialogue100) {
  const history = [];
  for (const [turn, test] of scenario.turns.entries()) {
    const matches = original.results.filter(r => r.scenario === scenario.id && r.turn === turn + 1);
    if (matches.length !== 1 || matches[0].prompt !== test.prompt || !matches[0].answer || matches[0].error) throw Error('Invalid original history');
    const previous = matches[0];
    history.push({ role: 'user', content: test.prompt });
    const math = calculate(test.prompt);
    const request = !math && mathRequest(test.prompt);
    const exact = math || (request && solveMath(request));
    const hits = exact ? [] : index.search(retrievalQuery(history), 2);
    const messages = formatConversation(buildMessages({ messages: history }, hits));
    rows.push({ scenario: scenario.id, turn: turn + 1, inputChanged: JSON.stringify(messages) !== JSON.stringify(previous.messages), sources: hits.map(h => h.id), bytes: utf8Size(JSON.stringify(messages)) });
    history.push({ role: 'assistant', content: previous.answer, truncated: previous.finishReason === 'length' });
  }
}
const report = { method: 'Input construction only, with fixed original generated histories; no new model responses.', knowledgeSha256: createHash('sha256').update(knowledge).digest('hex'), changed: rows.filter(r => r.inputChanged).length, unchanged: rows.filter(r => !r.inputChanged).length, rows };
await writeFile(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ changed: report.changed, unchanged: report.unchanged, changedRows: rows.filter(r => r.inputChanged), output }));
