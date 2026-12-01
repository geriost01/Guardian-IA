import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile, rename, access } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { dialogue100 } from './dialogue-100-cases.mjs';
import { buildMessages, calculate, cleanAnswer, KnowledgeIndex, normalizeEntry, retrievalQuery, utf8Size } from '../src/core.js';
import { spanishTerms } from '../src/search-spanish.js';
import { formatConversation } from '../src/conversation-format.js';
import { mathRequest } from '../src/math-request.js';
import { solveMath } from '../src/math-core.js';
import { concisePrompt } from './evaluation-concise-prompt.mjs';
import { SYSTEM_PROMPT } from '../src/system-prompt.js';
import { loadDialogueCases } from './evaluation-cases.mjs';
import { isolatedRequest } from './evaluation-isolated-format.mjs';
import { speakerRequest } from './evaluation-speaker-format.mjs';
import { attributedRequest } from './evaluation-attributed-format.mjs';
import { answerWithCalculator } from './evaluation-calculator.mjs';
import { answerWithMediator } from './evaluation-mediator.mjs';

const { values } = parseArgs({ options: { mediator: { type: 'boolean', default: false }, output: { type: 'string', default: '.local/dialogue-100-baseline.json' }, 'model-id': { type: 'string', default: 'qwen3' }, ids: { type: 'string' }, native: { type: 'boolean', default: false }, isolated: { type: 'boolean', default: false }, labeled: { type: 'boolean', default: false }, attributed: { type: 'boolean', default: false }, calculator: { type: 'boolean', default: false }, resume: { type: 'boolean', default: false }, 'max-tokens': { type: 'string', default: '700' }, concise: { type: 'boolean', default: false }, 'prompt-file': { type: 'string' }, 'system-file': { type: 'string' }, 'cases-file': { type: 'string' }, limit: { type: 'string' }, replay: { type: 'string' }, 'changed-only': { type: 'boolean', default: false } } });
if ([values.native, values.isolated, values.labeled, values.attributed].filter(Boolean).length > 1) throw Error('Choose only one experimental format');
if (values.mediator && (!values.native || values.calculator || values.replay)) throw Error('Mediator requires native format without calculator or replay');
const models = {
  qwen3: { path: '.local/qwen3-4b-q4.gguf', sha256: '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e' },
  qwen35: { path: '.local/qwen35-4b-q4.gguf', sha256: '13c16f426047e2de38cd075bdade4a7bcbc8c774384876f677740cda65f8a983' },
};
if (!Object.hasOwn(models, values['model-id'])) throw Error('Unsupported evaluation model id');
if (values.concise && values['prompt-file']) throw Error('Choose concise or prompt-file, not both');
const instructionSuffix = values['prompt-file'] ? await readFile(values['prompt-file'], 'utf8') : values.concise ? concisePrompt : '';
const systemPromptOverride = values['system-file'] ? (await readFile(values['system-file'], 'utf8')).trim() : null;
if (systemPromptOverride !== null && (!systemPromptOverride || utf8Size(systemPromptOverride) > utf8Size(SYSTEM_PROMPT))) throw Error('Compact system experiment must be nonempty and no larger than the production system');
if (utf8Size(instructionSuffix) > 1800) throw Error('Experimental instructions exceed the reserved context budget');
const caseText = values['cases-file'] ? await readFile(values['cases-file'], 'utf8') : null;
const cases = (caseText ? loadDialogueCases(caseText) : dialogue100).filter(s => !values.ids || values.ids.split(',').includes(s.id));
if (!cases.length) throw Error('No scenarios selected');
if (values.limit && (!Number.isInteger(Number(values.limit)) || Number(values.limit) < 1)) throw Error('Limit must be a positive integer');
const maxTokens = Number(values['max-tokens']);
if (!Number.isInteger(maxTokens) || maxTokens < 32 || maxTokens > 700) throw Error('Max tokens must be between 32 and 700');
let previous = null;
try {
  await access(values.output);
  if (!values.resume) throw Error('Output already exists; choose a new path to preserve the previous evaluation: ' + values.output);
  previous = JSON.parse(await readFile(values.output, 'utf8'));
} catch (error) { if (error.code !== 'ENOENT') throw error; }
if (values.resume && !previous) throw Error('Cannot resume a missing report');
if (values['changed-only'] && !values.replay) throw Error('Changed-only requires a replay report');
const replay = values.replay ? JSON.parse(await readFile(values.replay, 'utf8')) : null;
if (replay) for (const scenario of cases) for (const [turn, test] of scenario.turns.entries()) {
  const matches = replay.results.filter(r => r.scenario === scenario.id && r.turn === turn + 1);
  if (matches.length !== 1 || matches[0].prompt !== test.prompt || !matches[0].answer || matches[0].error) throw Error('Replay requires one successful matching original turn');
}
const model = models[values['model-id']].path;
const expected = models[values['model-id']].sha256;
if (replay && replay.sha256 !== expected) throw Error('Replay model must match');
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
if (hash.digest('hex') !== expected) throw Error('Model verification failed');
const index = new KnowledgeIndex(JSON.parse(await readFile('dist/knowledge/base.json', 'utf8')).map(e => normalizeEntry(e, e.source || 'Base local')), { tokenize: spanishTerms, expandKeywordsOnly: true });
const key = randomUUID(), origin = 'http://127.0.0.1:4196';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
const sampling = { temperature: 0.2, top_p: 0.9, top_k: 20, min_p: 0, repeat_penalty: 1, seed: 42, max_tokens: maxTokens, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } };
const sourceHashes = {};
if (values.mediator) sourceHashes['scripts/evaluation-mediator.mjs'] = createHash('sha256').update(await readFile('scripts/evaluation-mediator.mjs')).digest('hex');
sourceHashes['scripts/evaluation-attributed-format.mjs'] = createHash('sha256').update(await readFile('scripts/evaluation-attributed-format.mjs')).digest('hex');
sourceHashes['scripts/evaluation-calculator.mjs'] = createHash('sha256').update(await readFile('scripts/evaluation-calculator.mjs')).digest('hex');
sourceHashes['scripts/evaluation-clock.mjs'] = createHash('sha256').update(await readFile('scripts/evaluation-clock.mjs')).digest('hex');
for (const path of ['src/core.js', 'src/system-prompt.js', 'src/conversation-format.js', 'src/search-spanish.js', 'src/math-request.js', 'src/math-core.js', 'dist/knowledge/base.json', 'scripts/evaluate-100.mjs', 'scripts/dialogue-100-cases.mjs', 'scripts/evaluation-concise-prompt.mjs', 'scripts/evaluation-isolated-format.mjs', 'scripts/evaluation-speaker-format.mjs']) {
  sourceHashes[path] = createHash('sha256').update(await readFile(path)).digest('hex');
}
if (values['prompt-file']) sourceHashes[values['prompt-file']] = createHash('sha256').update(instructionSuffix).digest('hex');
if (values['system-file']) sourceHashes[values['system-file']] = createHash('sha256').update(systemPromptOverride).digest('hex');
if (values['cases-file']) sourceHashes[values['cases-file']] = createHash('sha256').update(caseText).digest('hex');
const report = { started: new Date().toISOString(), model, sha256: expected, runtime: 'b10663', backend: 'native CPU, not browser', format: values.native ? 'native roles experiment' : values.isolated ? 'isolated current request experiment' : values.labeled ? 'Spanish speaker labels experiment' : 'production', instructionSuffix, sourceHashes, sampling, replay: values.replay || null, historyMode: replay ? 'Fixed original generated histories; not regenerated conversations' : 'Actual generated conversation', unchangedSkipped: 0, results: [] };
report.calculatorExperiment = values.calculator;
if (values.mediator) report.format = 'native roles with experimental intent mediator';
report.systemPromptOverride = systemPromptOverride;
if (values.attributed) report.format = 'explicit speaker attribution experiment';
if (previous) {
  for (const field of ['model', 'sha256', 'runtime', 'format', 'instructionSuffix', 'sourceHashes', 'sampling', 'replay', 'historyMode', 'calculatorExperiment', 'systemPromptOverride']) {
    if (JSON.stringify(previous[field]) !== JSON.stringify(report[field])) throw Error('Cannot resume changed evaluation: ' + field);
  }
  if (values.replay || values['changed-only']) throw Error('Resume is only supported for actual generated histories');
  const expected = cases.flatMap(s => s.turns.map((t, i) => ({ scenario: s.id, turn: i + 1, prompt: t.prompt })));
  if (!Array.isArray(previous.results) || previous.results.length > expected.length) throw Error('Invalid saved result count');
  for (const [i, row] of previous.results.entries()) {
    if (['scenario', 'turn', 'prompt'].some(k => row[k] !== expected[i][k]) || (!row.answer && !row.error)) throw Error('Invalid saved conversation prefix');
  }
  report.started = previous.started;
  report.results = previous.results;
  report.resumedAt = [...(previous.resumedAt || []), new Date().toISOString()];
}
const checkpoint = async () => { await writeFile(values.output + '.tmp', JSON.stringify(report, null, 2)); await rename(values.output + '.tmp', values.output); };
const server = spawn('.local/llama-b10663/llama-server.exe', ['-m', model, '--host', '127.0.0.1', '--port', '4196', '--api-key', key, '-c', '8192', '-b', '128', '-ub', '64', '-t', '6', '-ngl', '0', '--parallel', '1', '--jinja', '-fa', 'on', '-ctk', 'q8_0', '-ctv', 'q8_0'], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let logs = '', spawnError;
server.on('error', e => { spawnError = e; });
server.stdout.on('data', b => { logs += b; }); server.stderr.on('data', b => { logs += b; });
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw Error('Server exited: ' + logs.slice(-1500));
    if (await fetch(origin + '/health', { headers, signal: AbortSignal.timeout(1000) }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw Error('Model load timed out');
  for (const scenario of cases) {
    const history = [];
    for (const [turn, test] of scenario.turns.entries()) {
      const saved = previous?.results.find(row => row.scenario === scenario.id && row.turn === turn + 1);
      if (saved) {
        history.push({ role: 'user', content: saved.prompt });
        if (saved.answer) history.push({ role: 'assistant', content: saved.answer, truncated: saved.finishReason === 'length' });
        continue;
      }
      if (values.limit && report.results.length >= Number(values.limit)) break;
      history.push({ role: 'user', content: test.prompt });
      const start = performance.now();
      const math = calculate(test.prompt);
      const request = !math && mathRequest(test.prompt);
      const exact = math || (request && solveMath(request));
      const hits = exact ? [] : index.search(retrievalQuery(history), 2);
      const base = buildMessages({ messages: history }, hits, { budget: 6500 - utf8Size(instructionSuffix) });
      if (instructionSuffix) base[0].content = SYSTEM_PROMPT + instructionSuffix + base[0].content.slice(SYSTEM_PROMPT.length);
      if (systemPromptOverride) base[0].content = systemPromptOverride + base[0].content.slice(SYSTEM_PROMPT.length);
      const messages = values.native ? base : values.isolated ? isolatedRequest(base) : values.labeled ? speakerRequest(base) : values.attributed ? attributedRequest(base) : formatConversation(base);
      const row = { scenario: scenario.id, turn: turn + 1, ...test, sources: hits.map(h => ({ id: h.id, source: h.source, score: h.score })), messages };
      const original = replay?.results.find(r => r.scenario === scenario.id && r.turn === turn + 1);
      if (original && values['changed-only'] && !values.calculator && JSON.stringify(messages) === JSON.stringify(original.messages)) {
        history.push({ role: 'assistant', content: original.answer, truncated: original.finishReason === 'length' });
        report.unchangedSkipped++;
        continue;
      }
      if (original) row.originalAnswer = original.answer;
      try {
        if (exact) { row.answer = exact; row.mode = 'calculation'; row.finishReason = 'stop'; }
        else {
          const generate = async options => {
            const response = await fetch(origin + '/v1/chat/completions', { method: 'POST', headers, signal: AbortSignal.timeout(180000), body: JSON.stringify({ ...sampling, ...options, stream: false }) });
            if (!response.ok) throw Error(await response.text());
            return response.json();
          };
          const toolRun = values.calculator ? await answerWithCalculator(messages, generate) : null;
          const mediatorRun = values.mediator ? await answerWithMediator(messages, generate) : null;
          if (mediatorRun) row.mediatorTrace = mediatorRun.trace;
          if (toolRun) row.toolTrace = toolRun.trace;
          const result = toolRun ? toolRun.response : mediatorRun ? mediatorRun.response : await generate({ messages });
          row.answer = cleanAnswer(result.choices[0].message.content);
          row.mode = 'model'; row.finishReason = result.choices[0].finish_reason;
          row.usage = result.usage; row.timings = result.timings;
          if (!row.answer) throw Error('Empty answer');
        }
      } catch (error) { row.error = error.message; }
      const prior = original || row;
      if (prior.answer) history.push({ role: 'assistant', content: prior.answer, truncated: prior.finishReason === 'length' });
      row.milliseconds = Math.round(performance.now() - start);
      report.results.push(row); await checkpoint();
      console.log(JSON.stringify({ n: report.results.length, scenario: row.scenario, turn: row.turn, ms: row.milliseconds, answer: row.answer, error: row.error }));
    }
  }
  if (report.results.length + report.unchangedSkipped === cases.reduce((n, s) => n + s.turns.length, 0)) report.completed = new Date().toISOString();
  await checkpoint();
  console.log('Report: ' + values.output);
} finally {
  if (!spawnError && server.exitCode === null) { const exited = new Promise(resolve => server.once('exit', resolve)); server.kill(); await exited; }
  await writeFile(values.output + '.log', logs.replaceAll(key, '[redacted]'));
}
