import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { KnowledgeIndex, normalizeEntry, retrievalQuery } from '../src/core.js';
import { normalizeColloquialSpanish } from '../src/colloquial-spanish.js';
import { spanishTerms } from '../src/search-spanish.js';

const pack = JSON.parse(await readFile(new URL('../guardian-verified-references.json', import.meta.url), 'utf8'));
const index = new KnowledgeIndex(pack.entries.map(e => normalizeEntry(e, e.source)), { tokenize: spanishTerms, expandKeywordsOnly: true });

test('primary reference summaries retain provenance and contain no conversation scripts', () => {
  assert.equal(pack.version, 1);
  assert.equal(new Set(pack.entries.map(e => e.id)).size, pack.entries.length);
  for (const entry of pack.entries) {
    assert(entry.title && entry.answer && entry.source && entry.topics.length);
    assert(!Object.hasOwn(entry, 'prompt'));
    assert(!Object.hasOwn(entry, 'messages'));
    assert(entry.source_urls.length);
    for (const url of entry.source_urls) {
      const source = new URL(url);
      assert.equal(source.protocol, 'https:');
      assert(['www.amd.com', 'openstax.org', 'docs.python.org', 'developer.mozilla.org', 'www.asale.org', 'support.apple.com', 'www.epa.gov'].includes(source.hostname));
    }
  }
});

test('colloquial references support meaning without hijacking unrelated requests', () => {
  for (const [query,id] of [
    ['significado de parcero y parce','reference-colloquial-parcero'],
    ['expresion ni de vainas significado','reference-colloquial-vaina'],
    ['pena verguenza timidez','reference-colloquial-pena'],
    ['que significa parar bolas','reference-colloquial-parar-bolas'],
  ]) assert(index.search(query).some(hit=>hit.id===id),query);
  for(const query of ['parce como reparo un ventilador que no gira','oye parce necesito preparar una entrevista de trabajo','esa vaina del computador no enciende desde ayer']) {
    assert(!index.search(query).some(hit=>hit.id.startsWith('reference-colloquial-')),query);
  }
});

test('references can be retrieved with varied technical language rather than exact questions', () => {
  for (const [query, ids] of [
    ['socket Ryzen 5600', ['reference-amd-am4']],
    ['B650 AM4 compatibilidad', ['reference-amd-am5']],
    ['placa modelo BIOS arrancar', ['reference-amd-bios']],
    ['metal madera misma temperatura piel', ['reference-heat-conduction']],
    ['ventilador sudor evaporacion aire', ['reference-heat-convection']],
    ['Python parametro predeterminado lista mutable', ['reference-python-defaults']],
    ['Python alias lista identidad', ['reference-python-objects']],
    ['JavaScript igualdad estricta conversion tipo', ['reference-js-equality']],
  ]) {
    assert(index.search(query, 2).some(hit => ids.includes(hit.id)), query);
  }
});

test('swollen battery reference is retrieved after common spelling normalization', () => {
  const query = normalizeColloquialSpanish('oye la bateria esta inchada, q hago primero?');
  const hit = index.search(query, 2).find(entry => entry.id === 'reference-swollen-lithium-battery');
  assert(hit, query);
  assert.match(hit.text, /deja de usar y cargar/i);
  assert.match(hit.text, /no (?:lo|la) abras|no abrir/i);
});

test('successive short followups retrieve the original technical reference', () => {
  const history = ['socket Ryzen 5600', 'Explicame mas', 'Por que?'].map(content => ({ role: 'user', content }));
  assert(index.search(retrievalQuery(history), 2).some(hit => hit.id === 'reference-amd-am4'));
  history.push({ role: 'user', content: 'Python parametro predeterminado lista mutable' }, { role: 'user', content: 'Explicame mas' }, { role: 'user', content: 'Por que?' });
  const hits = index.search(retrievalQuery(history), 2);
  assert(hits.some(hit => hit.id === 'reference-python-defaults'));
  assert(!hits.some(hit => hit.id.startsWith('reference-amd')));
});

test('unrelated conversations cannot retrieve a technical reference from an incidental word', () => {
  for (const query of ['Mi vecino esta celoso', 'Quiero una historia sobre una llave', 'Estoy triste por mi pareja']) assert.equal(index.search(query).length, 0, query);
});

test('distinctive reference anchors survive conversational filler without changing ordinary document retrieval', () => {
  const query = 'Tengo un Ryzen 5600 de escritorio y estoy mirando placas B650. Coinciden sus sockets? Dime cuales son.';
  assert(index.search(query).some(hit => hit.id === 'reference-amd-am4'));
  assert(index.search('Ahora pensemos en aire: por que el ventilador ayuda a evaporar sudor? Contesta breve.').some(hit => hit.id === 'reference-heat-convection'));
  const entry = { id: 'book', title: 'alpha beta', keywords: 'alpha beta', text: 'alpha beta' };
  assert.equal(new KnowledgeIndex([entry]).search('alpha beta many filler words totally unrelated question').length, 0);
  assert.equal(index.search('Mi primo vende madera y le gusta bailar').length, 0);
  assert.equal(index.search('Cambiemos a lentes: se empanan al entrar del frio a una cocina caliente. De donde sale esa agua?').length, 0);
});
