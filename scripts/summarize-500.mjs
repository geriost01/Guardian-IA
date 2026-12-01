import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { summarizeEvaluations } from './evaluation-summary.mjs';

const batches = [];
const review = JSON.parse(await readFile('scripts/dialogue-500-review.json', 'utf8'));
for (const n of [1, 2, 3, 4, 5]) {
  const casePath = `scripts/dialogue-500-batch${n}.json`;
  const reportPath = `.local/dialogue-500-batch${n}-20261003.json`;
  const reportText = await readFile(reportPath, 'utf8');
  if (review.reportHashes?.[reportPath] !== createHash('sha256').update(reportText).digest('hex')) throw Error(`Review is not bound to this report: ${reportPath}`);
  batches.push({ casePath, caseText: await readFile(casePath, 'utf8'), report: JSON.parse(reportText) });
}
const summary = summarizeEvaluations(batches, review);
await writeFile('.local/dialogue-500-summary-20261003.json', JSON.stringify(summary, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
