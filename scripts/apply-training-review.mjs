import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditTrainingSplits } from './training-data-audit.mjs';

export const rowFingerprint = row => createHash('sha256').update(JSON.stringify(row)).digest('hex');

export function applyTrainingReview(splits, review) {
  if (!review.reviewer || !review.revision || !Array.isArray(review.decisions)) throw Error('Incomplete review metadata');
  const all = new Map();
  for (const rows of Object.values(splits)) for (const row of rows) {
    if (all.has(row.id)) throw Error('Duplicate candidate id');
    all.set(row.id, row);
  }
  const decisions = new Map();
  for (const decision of review.decisions) {
    if (!all.has(decision.id) || decisions.has(decision.id)) throw Error('Unknown or duplicate review id');
    if (!['approve', 'reject', 'needs-review'].includes(decision.decision) || !decision.reason?.trim()) throw Error('Invalid review decision');
    if (decision.decision === 'approve' && decision.rowSha256 !== rowFingerprint(all.get(decision.id))) throw Error('Approval does not match exact candidate content');
    decisions.set(decision.id, decision);
  }
  const approved = {}, counts = {};
  for (const split of ['train', 'validation', 'test']) {
    approved[split] = [];
    counts[split] = { approved: 0, rejected: 0, pending: 0 };
    for (const row of splits[split]) {
      const decision = decisions.get(row.id);
      if (decision?.decision === 'reject') counts[split].rejected++;
      else if (decision?.decision === 'approve') {
        approved[split].push({ ...structuredClone(row), reviewed: true, reviewStatus: 'approved', reviewer: review.reviewer, reviewReason: decision.reason });
        counts[split].approved++;
      } else counts[split].pending++;
    }
  }
  const audit = Object.values(approved).every(rows => rows.length) ? auditTrainingSplits(approved) : null;
  return { approved, counts, audit, status: audit ? 'reviewed-subset-structurally-valid' : 'NOT_READY_FOR_TRAINING' };
}

async function main() {
  const directory = '.local/spanish-training-candidates';
  const manifest = JSON.parse(await readFile(`${directory}/manifest.json`));
  const review = JSON.parse(await readFile('training/source-review.json'));
  if (manifest.revision !== review.revision) throw Error('Review/source revision mismatch');
  const splits = {};
  for (const split of ['train', 'validation', 'test']) {
    const text = await readFile(`${directory}/${split}.candidate.jsonl`, 'utf8');
    const hash = createHash('sha256').update(text).digest('hex');
    if (hash !== manifest.stats[split].sha256) throw Error(`Changed candidates: ${split}`);
    splits[split] = text.trim().split('\n').map(JSON.parse);
  }
  const { approved, ...summary } = applyTrainingReview(splits, review);
  await writeFile('.local/training-review-summary.json', JSON.stringify(summary, null, 2), { flag: 'wx' });
  console.log(JSON.stringify(summary, null, 2));
  // Intentionally no training export or remote upload from this review command.
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
