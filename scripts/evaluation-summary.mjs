import { createHash } from 'node:crypto';
import { loadDialogueCases } from './evaluation-cases.mjs';

function percentile(values, fraction) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)];
}

export function summarizeEvaluations(batches, review) {
  const expectedIds = new Set();
  const prompts = new Set();
  const groups = new Map();
  const totals = { expected: 0, generated: 0, technicalErrors: 0, truncated: 0, reviewed: 0, pass: 0, partial: 0, fail: 0 };
  const batchSummaries = [];
  for (const { casePath, caseText, report } of batches) {
    const scenarios = loadDialogueCases(caseText);
    const expected = scenarios.flatMap(s => {
      if (expectedIds.has(s.id)) throw Error(`Duplicate scenario: ${s.id}`);
      expectedIds.add(s.id);
      return s.turns.map((t, i) => ({ ...t, scenario: s.id, turn: i + 1 }));
    });
    for (const t of expected) {
      if (prompts.has(t.prompt)) throw Error('Duplicate prompt across batches');
      prompts.add(t.prompt);
    }
    if (report.sourceHashes?.[casePath] !== createHash('sha256').update(caseText).digest('hex')) throw Error(`Case hash mismatch: ${casePath}`);
    if (!Array.isArray(report.results) || report.results.length > expected.length) throw Error('Invalid report results');
    report.results.forEach((row, i) => {
      if (['scenario', 'turn', 'prompt'].some(key => row[key] !== expected[i][key])) throw Error('Report is not the expected chronological prefix');
      if (!row.error && (typeof row.answer !== 'string' || !row.answer.trim())) throw Error('Missing generated answer');
      if (!row.error && (!Number.isFinite(row.milliseconds) || row.milliseconds < 0)) throw Error('Invalid response timing');
    });
    if (report.completed && report.results.length !== expected.length) throw Error('Incomplete report marked completed');
    const revision = Object.fromEntries(Object.entries(report.sourceHashes).filter(([key]) => key.startsWith('src/') || key.startsWith('dist/')).sort(([a], [b]) => a.localeCompare(b)));
    const variant = createHash('sha256').update(JSON.stringify({ revision, model: report.sha256, sampling: report.sampling, format: report.format, suffix: report.instructionSuffix, calculator: report.calculatorExperiment, runtime: report.runtime, backend: report.backend, historyMode: report.historyMode, ...(report.systemPromptOverride ? { systemPromptOverride: report.systemPromptOverride } : {}) })).digest('hex').slice(0, 12);
    if (!groups.has(variant)) groups.set(variant, { variant, sourceHashes: revision, sampling: report.sampling, backend: report.backend, rows: [] });
    groups.get(variant).rows.push(...report.results);
    totals.expected += expected.length;
    totals.generated += report.results.filter(r => !r.error).length;
    totals.technicalErrors += report.results.filter(r => r.error).length;
    totals.truncated += report.results.filter(r => r.finishReason === 'length').length;
    batchSummaries.push({ casePath, variant, started: report.started, completed: report.completed || null, attempted: report.results.length, expected: expected.length });
    for (const scenario of scenarios) {
      const reviewed = review.scenarios?.[scenario.id];
      if (!reviewed) continue;
      const rows = report.results.filter(r => r.scenario === scenario.id);
      if (rows.length !== scenario.turns.length || !Array.isArray(reviewed.scores) || reviewed.scores.length !== rows.length || !reviewed.scores.every(s => [0, 1, 2].includes(s)) || !reviewed.notes?.trim()) throw Error(`Invalid complete review: ${scenario.id}`);
      reviewed.scores.forEach((score, i) => {
        if (score === 2 && (rows[i].error || rows[i].finishReason === 'length')) throw Error('Technical failure or truncation cannot receive a full pass');
        totals.reviewed++;
        totals[['fail', 'partial', 'pass'][score]]++;
      });
    }
  }
  for (const id of Object.keys(review.scenarios || {})) if (!expectedIds.has(id)) throw Error(`Unknown review scenario: ${id}`);
  return {
    method: review.method,
    scope: 'Native CPU conversations; not Chrome or iPhone performance. Variants used different conversations, not a paired comparison.',
    ...totals,
    unreviewed: totals.expected - totals.reviewed,
    allExecuted: batchSummaries.every(b => b.completed && b.attempted === b.expected),
    semanticReviewComplete: totals.reviewed === totals.expected,
    batchSummaries,
    variants: [...groups.values()].map(({ rows, ...group }) => ({ ...group, responses: rows.length, medianMs: percentile(rows.filter(r => !r.error).map(r => r.milliseconds), .5), p95Ms: percentile(rows.filter(r => !r.error).map(r => r.milliseconds), .95) })),
  };
}
