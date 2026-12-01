import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { loadDialogueCases } from './evaluation-cases.mjs';

// Run sequentially: two loaded models exceed the available RAM on the test PC.
for (const batch of [2, 3, 4, 5]) {
  const casesFile = `scripts/dialogue-500-batch${batch}.json`;
  const output = `.local/dialogue-500-batch${batch}-20261003.json`;
  const caseText = await readFile(casesFile, 'utf8');
  const cases = loadDialogueCases(caseText);
  const expected = cases.flatMap(s => s.turns.map((turn, i) => ({ scenario: s.id, turn: i + 1, prompt: turn.prompt })));
  const saved = await readFile(output, 'utf8').then(JSON.parse).catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (saved?.completed) {
    if (saved.sourceHashes[casesFile] !== createHash('sha256').update(caseText).digest('hex') || saved.results.length !== expected.length || saved.results.some((row, i) => ['scenario', 'turn', 'prompt'].some(k => row[k] !== expected[i][k]))) throw Error('Completed report does not match requested batch');
    console.log(JSON.stringify({ batch, status: 'already-complete', count: saved.results.length }));
    continue;
  }
  console.log(JSON.stringify({ batch, status: saved ? 'resuming' : 'starting' }));
  const args = ['scripts/evaluate-100.mjs', '--cases-file', casesFile, '--max-tokens', '240', '--output', output, ...(saved ? ['--resume'] : [])];
  const child = spawn(process.execPath, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] });
  let pending = '';
  child.stdout.on('data', data => {
    pending += data;
    const lines = pending.split('\n');
    pending = lines.pop();
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        if (row.n % 10 === 0 || row.error) console.log(JSON.stringify({ batch, n: row.n, scenario: row.scenario, turn: row.turn, milliseconds: row.ms, error: row.error }));
      } catch { if (line.startsWith('Report:')) console.log(line); }
    }
  });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
  if (code !== 0) throw Error(`Batch ${batch} stopped with code ${code}; saved responses are retained.`);
}
console.log('All remaining 500-test batches completed. Semantic review is still required.');
