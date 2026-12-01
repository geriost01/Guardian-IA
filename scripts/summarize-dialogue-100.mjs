import { readFile, writeFile } from 'node:fs/promises';
import { dialogue100 } from './dialogue-100-cases.mjs';
import { baselineReview, candidateReview } from './dialogue-100-review.mjs';
import { parseArgs } from 'node:util';
import { loadDialogueCases } from './evaluation-cases.mjs';
import { createHash } from 'node:crypto';

const { values } = parseArgs({ options: {
  'cases-file': { type: 'string' }, 'review-file': { type: 'string' },
  baseline: { type: 'string', default: '.local/dialogue-100-baseline.json' },
  candidate: { type: 'string', default: '.local/dialogue-100-candidate.json' },
  output: { type: 'string', default: '.local/dialogue-100-summary.json' },
  markdown: { type: 'string', default: 'EVALUACION-100-2026-09-30.md' },
  description: { type: 'string' },
} });
if (values['cases-file'] && (!values['review-file'] || values.output === '.local/dialogue-100-summary.json' || values.markdown === 'EVALUACION-100-2026-09-30.md')) {
  throw Error('Additional cases require their own review and output files');
}
const cases = values['cases-file'] ? loadDialogueCases(await readFile(values['cases-file'], 'utf8')) : dialogue100;
const reviews = values['review-file'] ? JSON.parse(await readFile(values['review-file'], 'utf8')) : { baseline: baselineReview, candidate: candidateReview };
const expectedCount = cases.reduce((sum, scenario) => sum + scenario.turns.length, 0);
for (const review of Object.values(reviews)) {
  if (!review || typeof review !== 'object' || Array.isArray(review)) throw Error('Invalid review object');
  for (const [id, decisions] of Object.entries(review)) {
    const scenario = cases.find(s => s.id === id);
    if (!scenario || !Array.isArray(decisions) || decisions.length !== scenario.turns.length) throw Error('Invalid review scenario: ' + id);
    for (const decision of decisions) {
      if (decision !== null && (!Array.isArray(decision) || ![0, 1, 2].includes(decision[0]) || typeof decision[1] !== 'string' || !decision[1].trim())) throw Error('Invalid review decision: ' + id);
    }
  }
}

const reports = [];
for (const [name, file, review] of [
  ['baseline', values.baseline, reviews.baseline || {}],
  ['candidate', values.candidate, reviews.candidate || {}],
]) {
  const raw = await readFile(file, 'utf8').catch(error => { if (error.code === 'ENOENT') return null; throw error; });
  if (!raw) continue;
  const report = JSON.parse(raw);
  const seen = new Set();
  const rows = report.results.map(row => {
    const key = `${row.scenario}:${row.turn}`;
    const expected = cases.find(s => s.id === row.scenario)?.turns[row.turn - 1];
    if (!expected || expected.prompt !== row.prompt || seen.has(key)) throw Error('Invalid/duplicate evaluation row: ' + key);
    seen.add(key);
    const decision = review[row.scenario]?.[row.turn - 1];
    if (decision && (![0, 1, 2].includes(decision[0]) || !decision[1])) throw Error('Invalid review: ' + key);
    return { key, scenario: row.scenario, turn: row.turn, milliseconds: row.milliseconds, outputTokens: row.usage?.completion_tokens || 0,
      promptProcessed: row.timings?.prompt_n || 0, cached: row.timings?.cache_n || 0, error: row.error,
      truncated: row.finishReason === 'length', score: decision?.[0] ?? null, critique: decision?.[1] ?? 'Pendiente de revision' };
  });
  const durations = rows.filter(r => !r.error).map(r => r.milliseconds).sort((a, b) => a - b);
  const quantile = p => durations.length ? durations[Math.ceil(p * durations.length) - 1] : null;
  const sum = field => rows.reduce((total, row) => total + row[field], 0);
  reports.push({ name, file, sourceReportSha256: createHash('sha256').update(raw).digest('hex'), backend: report.backend, complete: Boolean(report.completed) && rows.length === expectedCount,
    reviewed: rows.filter(r => r.score !== null).length,
    passed: rows.filter(r => r.score === 2).length, partial: rows.filter(r => r.score === 1).length,
    failed: rows.filter(r => r.score === 0).length, technicalErrors: rows.filter(r => r.error).length,
    truncated: rows.filter(r => r.truncated).length, medianMs: quantile(0.5), p95Ms: quantile(0.95),
    outputTokens: sum('outputTokens'), promptProcessed: sum('promptProcessed'), cached: sum('cached'), rows });
}
const baseline = reports.find(r => r.name === 'baseline');
const candidate = reports.find(r => r.name === 'candidate');
const paired = (candidate?.rows || []).flatMap(row => {
  const previous = baseline?.rows.find(r => r.key === row.key);
  return previous?.score != null && row.score != null ? [{ key: row.key, before: previous.score, after: row.score }] : [];
});
const comparison = { reviewedPairs: paired.length, improved: paired.filter(r => r.after > r.before), regressed: paired.filter(r => r.after < r.before), unchanged: paired.filter(r => r.after === r.before).length };
await writeFile(values.output, JSON.stringify({ method: 'Manual criterion-based review by coding assistant; native CPU times are not browser times.', caseDefinitionsSha256: createHash('sha256').update(JSON.stringify(cases)).digest('hex'), reviewsSha256: createHash('sha256').update(JSON.stringify(reviews)).digest('hex'), comparison, reports }, null, 2));
const lines = [
  `# Evaluacion de ${expectedCount} mensajes de Guardian`, '',
  `${cases.length} conversaciones, con ${expectedCount} mensajes distintos. Cada turno utiliza las respuestas realmente generadas antes, no respuestas ideales insertadas en el historial.`, '',
  'Revision semantica manual del asistente de desarrollo; no es un juez independiente ni una certificacion de seguridad. 2 = cumple el criterio; 1 = parcialmente util con defecto relevante; 0 = falla. Un mensaje no revisado no cuenta como aprobado.', '',
  'Motor nativo llama.cpp b10663 en CPU, modelo Qwen3-4B Q4 verificado por SHA256. No son tiempos de Chrome ni del iPhone. La ejecucion secuencial en un PC en uso no es un benchmark de hardware aislado. Los turnos matematicos enrutados al calculador siguen la misma ruta de la aplicacion.', '',
  '| Variante | Finalizada | Revisadas | Cumplen | Parciales | Fallan | Errores tecnicos | Truncadas | Mediana s | P95 s |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...reports.map(r => `| ${r.name} | ${r.complete ? 'Si' : 'No'} | ${r.reviewed} | ${r.passed} | ${r.partial} | ${r.failed} | ${r.technicalErrors} | ${r.truncated} | ${(r.medianMs / 1000).toFixed(2)} | ${(r.p95Ms / 1000).toFixed(2)} |`), '',
  values.description || (values['cases-file'] ? 'La variante candidata es experimental. Sus mensajes y parametros exactos figuran en el informe de inferencia; esta tabla no acredita su publicacion.' : 'La candidata combina roles nativos del chat con una instruccion general de concision y precauciones practicas. No contiene respuestas a estas preguntas. Cambia dos factores a la vez: esta comparacion no permite atribuir por separado sus efectos.'), '',
  'Los archivos JSON locales incluyen prompts, criterios, mensajes enviados al modelo, respuestas, tiempos y parametros. Esta tabla no implica que la candidata se haya publicado.', '',
  `Comparacion de ${comparison.reviewedPairs} turnos revisados en ambas variantes: ${comparison.improved.length} mejoran de nota, ${comparison.regressed.length} empeoran y ${comparison.unchanged} mantienen la nota. Una misma nota no garantiza respuestas identicas.`, '',
  `Regresiones de nota: ${comparison.regressed.map(r => `${r.key} (${r.before} a ${r.after})`).join(', ') || 'Ninguna entre los turnos revisados.'}`, '',
];
for (const scenario of cases) {
  lines.push(`## ${scenario.id}`, '', '| Turno | Variante | Nota | Critica |', '| ---: | --- | ---: | --- |');
  for (let turn = 1; turn <= scenario.turns.length; turn++) for (const report of reports) {
    const row = report.rows.find(r => r.scenario === scenario.id && r.turn === turn);
    if (row) lines.push(`| ${turn} | ${report.name} | ${row.score ?? 'Pendiente'} | ${row.critique.replaceAll('|', '/')} |`);
  }
  lines.push('');
}
await writeFile(values.markdown, lines.join('\n'));
console.log(JSON.stringify(reports.map(({ rows, ...summary }) => summary), null, 2));
