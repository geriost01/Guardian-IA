import test from 'node:test';
import assert from 'node:assert/strict';
import { KnowledgeIndex, normalizeEntry, terms } from '../src/core.js';
import { spanishTerms } from '../src/search-spanish.js';

test('reference search matches Spanish inflections without editing source text', () => {
  const entries = [
    { id: 'skin', title: 'Quemadura', keywords: '', text: 'Esta ficha describe una lesion de la piel.' },
    { id: 'motor', title: 'Motor', keywords: '', text: 'Hay riesgo de quemaduras cerca del motor.' },
  ];
  const index = new KnowledgeIndex(entries, { tokenize: spanishTerms, expandKeywordsOnly: true });
  const results = index.search('quemaduras', 3, 0.1);
  assert.equal(results[0].id, 'skin');
  assert.equal(results[0].text, entries[0].text);
  assert.equal(index.search('quemadura', 3, 0.1)[0].id, 'skin');
  assert.deepEqual(index.search('recetas de arroz'), []);
});

test('stemming cannot promote an incidental verb as an unrelated topic', () => {
  const index = new KnowledgeIndex([
    { id: 'gas', title: 'Gas', keywords: 'hogar', text: 'Ventila y pide ayuda.' },
    { id: 'fan', title: 'Ventilador', keywords: '', text: 'Un aparato que mueve aire.' },
  ], { tokenize: spanishTerms, expandKeywordsOnly: true });
  assert.deepEqual(index.search('ventiladores', 3, 0.1).map(x => x.id), ['fan']);
});

test('accent variants, plurals and model identifiers remain searchable', () => {
  assert.deepEqual(spanishTerms('baterias'), spanishTerms('bater\u00eda'));
  assert.deepEqual(spanishTerms('conexiones'), spanishTerms('conexi\u00f3n'));
  assert.deepEqual(spanishTerms('B650 Qwen3'), ['b650', 'qwen3']);
  assert.deepEqual(terms('quemaduras'), ['quemaduras']);
});

test('normalization retains escalation criteria and warnings before detailed steps', () => {
  const entry = { id: 'machine', answer: 'Revisa el equipo.', when_to_escalate: ['humo visible', 'cable caliente'], warnings: ['No lo manipules energizado.'], steps: ['Identifica el modelo.'] };
  const before = structuredClone(entry);
  const normalized = normalizeEntry(entry, 'Manual');
  assert.match(normalized.text, /humo visible/);
  assert.match(normalized.text, /cable caliente/);
  assert(normalized.text.indexOf('humo visible') < normalized.text.indexOf('Identifica'));
  assert(normalized.text.indexOf('No lo manipules') < normalized.text.indexOf('Identifica'));
  assert.deepEqual(entry, before);
  assert.equal(normalized.source, 'Manual');
});
