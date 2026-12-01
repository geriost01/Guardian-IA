import { createReadStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const revision = '179dd21fc55192153d94adb0e0ce8f69e222bf75';
const source = `https://huggingface.co/datasets/OpenAssistant/oasst2/tree/${revision}`;
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const digest = text => createHash('sha256').update(text).digest('hex');

function eligible(node, role) {
  if (node.role !== role || node.lang !== 'es' || node.deleted || node.synthetic || node.review_result !== true) return false;
  if (typeof node.text !== 'string' || !node.text.trim()) return false;
  // Missing privacy/spam assessments are not treated as clean assessments.
  for (const label of ['pii', 'spam', 'lang_mismatch']) {
    if (node.labels?.[label]?.value !== 0) return false;
  }
  if (role === 'assistant') {
    if (!Number.isInteger(node.rank) || node.rank > 1 || node.rank < 0) return false;
    if (!(node.labels?.quality?.value >= 0.75) || !(node.labels?.fails_task?.value <= 0.2)) return false;
  }
  return true;
}

export function extractCandidate(tree) {
  if (tree.tree_state !== 'ready_for_export' || !tree.message_tree_id) return null;
  const paths = [];
  function visit(node, history = [], ids = [], bytes = 0) {
    const role = history.length % 2 ? 'assistant' : 'prompter';
    if (history.length >= 12 || !eligible(node, role) || !node.message_id || ids.includes(node.message_id)) return;
    const size = bytes + Buffer.byteLength(node.text);
    if (size > 6000) return;
    const messages = [...history, { role: role === 'prompter' ? 'user' : 'assistant', content: node.text }];
    const messageIds = [...ids, node.message_id];
    if (role === 'assistant') paths.push({ messages, messageIds });
    for (const child of node.replies || []) {
      if (child.parent_id === node.message_id) visit(child, messages, messageIds, size);
    }
  }
  visit(tree.prompt);
  paths.sort((a, b) => b.messages.length - a.messages.length || a.messageIds.join().localeCompare(b.messageIds.join()));
  const best = paths[0];
  if (!best) return null;
  const rootHash = digest(normalize(best.messages[0].content));
  const bucket = parseInt(rootHash.slice(0, 8), 16) % 100;
  return {
    split: bucket < 80 ? 'train' : bucket < 90 ? 'validation' : 'test',
    row: { id: `oasst2:${tree.message_tree_id}`, scenarioFamily: `root:${rootHash}`, source,
      license: 'apache-2.0', reviewed: false, reviewStatus: 'candidate-only',
      sourceTreeId: tree.message_tree_id, sourceMessageIds: best.messageIds,
      messages: best.messages },
  };
}

async function main() {
  const input = '.local/oasst2-ready.trees.jsonl.gz';
  const output = '.local/spanish-training-candidates';
  const hash = createHash('sha256');
  for await (const bytes of createReadStream(input)) hash.update(bytes);
  const sha256 = hash.digest('hex');
  if (sha256 !== '7a886a16ccfc1173c4f00a6897523e3c95b2785a86ee44a18a98f4f2807ee29b') throw Error('Source SHA-256 mismatch');
  const selected = new Map();
  let trees = 0, spanishRoots = 0, duplicates = 0;
  const stream = createReadStream(input).pipe(createGunzip());
  for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    const tree = JSON.parse(line); trees++;
    if (tree.prompt?.lang === 'es') spanishRoots++;
    const candidate = extractCandidate(tree);
    if (!candidate) continue;
    const key = candidate.row.scenarioFamily;
    const previous = selected.get(key);
    if (previous) duplicates++;
    if (!previous || candidate.row.messages.length > previous.row.messages.length) selected.set(key, candidate);
  }
  await mkdir(output); // Refuse to overwrite an existing review set.
  const stats = {};
  for (const split of ['train', 'validation', 'test']) {
    const rows = [...selected.values()].filter(c => c.split === split).map(c => c.row).sort((a, b) => a.id.localeCompare(b.id));
    const text = rows.map(r => JSON.stringify(r)).join('\n') + '\n';
    await writeFile(`${output}/${split}.candidate.jsonl`, text);
    stats[split] = { conversations: rows.length, multiTurn: rows.filter(r => r.messages.length >= 4).length, sha256: digest(text) };
  }
  const manifest = { source, revision, sourceSha256: sha256, trees, spanishRoots, duplicates, stats,
    status: 'NOT_APPROVED_FOR_TRAINING',
    limits: 'Automatic source-label filtering only. Requires factual, privacy, licensing/attribution, safety and contamination review. Root hashing does not detect semantic duplicates or pretraining overlap.' };
  await writeFile(`${output}/manifest.json`, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify(manifest, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
