import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { KnowledgeIndex, normalizeEntry, terms } from '../src/core.js';
import { spanishTerms } from '../src/search-spanish.js';

const entries = JSON.parse(await readFile('dist/knowledge/base.json', 'utf8'));
const documents = entries.map(entry => normalizeEntry(entry));
const options = { tokenize: spanishTerms, expandKeywordsOnly: true };
const current = new KnowledgeIndex(documents, options);
const baseline = new KnowledgeIndex(documents, options);
// Reproduce the previous frequency calculation, keeping all scoring logic identical.
baseline.frequencies = { get: doc => ({ get: word => doc.tokens.filter(token => token === word).length }) };
baseline.searchMetadata = { get: doc => ({ heading: new Set(spanishTerms(doc.title)), title: new Set(spanishTerms(`${doc.title} ${doc.keywords}`)), literal: new Set(terms(`${doc.title} ${doc.keywords} ${doc.text}`)) }) };
const queries = documents.filter(doc => doc.keywords).slice(0, 100).map(doc => doc.keywords);
for (const query of queries) assert.deepEqual(current.search(query), baseline.search(query));
const rounds = [];
for (let round = 0; round < 6; round++) {
  const times = {};
  for (const name of round % 2 ? ['current', 'baseline'] : ['baseline', 'current']) {
    const index = name === 'current' ? current : baseline;
    const start = performance.now();
    for (const query of queries) index.search(query);
    times[name] = performance.now() - start;
  }
  rounds.push(times);
}
const result = { entries: documents.length, queries: queries.length, exactResultsMatch: true, rounds,
  limitation: 'Search-only Node benchmark on this PC, not model generation or Safari. No intelligence score.' };
const output = `.local/retrieval-benchmark-${Date.now()}.json`;
await writeFile(output, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ output, ...result }, null, 2));
