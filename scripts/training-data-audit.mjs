import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

export function auditTrainingSplits(splits) {
  const ids = new Set(), prompts = new Map(), families = new Map();
  const counts = {};
  for (const split of ['train', 'validation', 'test']) {
    const rows = splits[split];
    if (!Array.isArray(rows) || !rows.length) throw Error(`${split}: nonempty split required`);
    counts[split] = rows.length;
    for (const row of rows) {
      if (typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id)) throw Error(`${split}: missing or duplicate id`);
      ids.add(row.id);
      for (const field of ['scenarioFamily', 'source', 'license']) {
        if (typeof row[field] !== 'string' || !row[field].trim()) throw Error(`${row.id}: missing ${field}`);
      }
      if (row.reviewed !== true) throw Error(`${row.id}: review required`);
      if (!Array.isArray(row.messages) || row.messages.length < 2) throw Error(`${row.id}: conversation required`);
      let expected = 'user';
      for (const [i, message] of row.messages.entries()) {
        if (typeof message.content !== 'string' || !message.content.trim()) throw Error(`${row.id}: empty message`);
        if (i === 0 && message.role === 'system') continue;
        if (message.role !== expected) throw Error(`${row.id}: invalid role sequence`);
        expected = expected === 'user' ? 'assistant' : 'user';
      }
      if (row.messages.at(-1).role !== 'assistant') throw Error(`${row.id}: final assistant answer required`);
      const family = normalize(row.scenarioFamily);
      const owner = families.get(family);
      if (owner && owner !== split) throw Error(`${row.id}: scenario family crosses ${owner}/${split}`);
      families.set(family, split);
      // Compare user turns independently of answers, so relabeling an answer cannot hide leakage.
      const key = fingerprint(row.messages.filter(m => m.role === 'user').map(m => normalize(m.content)));
      if (prompts.has(key)) throw Error(`${row.id}: duplicate user conversation (${prompts.get(key)})`);
      prompts.set(key, row.id);
    }
  }
  return { counts, datasetSha256: fingerprint(splits), status: 'structural-checks-passed',
    limitations: 'Does not certify factual quality, actual review, legal rights, semantic deduplication, or absence from pretraining.' };
}

async function main() {
  const paths = process.argv.slice(2);
  if (paths.length !== 3) throw Error('Usage: node scripts/training-data-audit.mjs train.jsonl validation.jsonl test.jsonl');
  const splits = {};
  for (const [i, split] of ['train', 'validation', 'test'].entries()) {
    const text = await readFile(paths[i], 'utf8');
    splits[split] = text.split(/\r?\n/).filter(line => line.trim()).map((line, n) => {
      try { return JSON.parse(line); } catch { throw Error(`${paths[i]}:${n + 1}: invalid JSON`); }
    });
  }
  console.log(JSON.stringify(auditTrainingSplits(splits), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
