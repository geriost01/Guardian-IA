import { readAll, write, remove } from './storage.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { normalizeEntry, KnowledgeIndex } from './core.js';
import { spanishTerms } from './search-spanish.js';

export async function installModule(module, signal) {
  const manifest = await fetch('./knowledge/catalog.json', { signal }).then(r => { if (!r.ok) throw Error('No se pudo leer el catálogo.'); return r.json(); });
  const item = manifest.find(m => m.id === module.id);
  if (!item) throw Error('Módulo desconocido.');
  const r = await fetch(`./knowledge/${module.id}.json`, { signal });
  if (!r.ok) throw Error('No se pudo descargar el módulo.');
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytesToHex(sha256(bytes)) !== item.sha256) throw Error('El módulo no pasó la verificación. Vuelve a intentarlo.');
  const entries = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(entries) || !entries.every(e => typeof e.answer === 'string')) throw Error('El formato del módulo no es válido.');
  await write('modules', { id: module.id, name: module.name, entries, bytes: bytes.length, sha256: item.sha256, installedAt: Date.now() });
}
export const uninstallModule = id => remove('modules', id);
export async function loadKnowledge() {
  let base = [];
  const r = await fetch('./knowledge/base.json');
  if (r.ok) base = await r.json();
  return new KnowledgeIndex(base.map(e => normalizeEntry(e, e.source || 'Base local')), { tokenize: spanishTerms, expandKeywordsOnly: true });
}
