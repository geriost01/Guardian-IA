import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const output = '.local/direct-answer-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }

const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = 'Answer the exact request without repeating it or adding a generic offer to help. Keep details needed for correctness, safety, or anything the user explicitly asked for.';
const cases = [
  { id: 'simple-fact', messages: [{ role: 'user', content: 'Mi vecino cultiva lechugas. ¿Qué hace él?' }], expected: 'State only that he grows lettuce.' },
  { id: 'only-one-phrase', messages: [{ role: 'user', content: 'Dame una frase sencilla para disculparme con mi clienta por confundir su nombre. Solo la frase.' }], expected: 'One usable apology sentence, no preamble or offer.' },
  { id: 'correction-and-roles', messages: [
    { role: 'user', content: 'Mi hermana puede venir el viernes; mi primo puede el sábado.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Corrijo: mi hermana solo puede el domingo. ¿Qué día puede mi hermana y qué día puede mi primo? Respóndeme en una línea.' },
  ], expected: 'Sister Sunday; cousin Saturday; one line.' },
  { id: 'uncertainty', messages: [{ role: 'user', content: 'Mi amiga no responde desde hace una hora. ¿Eso demuestra que está molesta conmigo? No inventes motivos.' }], expected: 'No; silence alone does not establish why.' },
  { id: 'language-switch', messages: [
    { role: 'user', content: 'La luz blanca se separa en colores al pasar por gotas de agua.' },
    { role: 'assistant', content: 'Exacto.' },
    { role: 'user', content: 'Could you restate that in simple English?' },
  ], expected: 'Simple English, preserve the meaning.' },
  { id: 'requested-detail', messages: [{ role: 'user', content: 'Explícame paso a paso por qué se forma un arcoíris y da un ejemplo cotidiano.' }], expected: 'Explain the process and one example; enough detail, not a generic offer.' },
  { id: 'colloquial-typos', messages: [{ role: 'user', content: 'ola soy rita arreglo radios y mi vecino oscar cultiva lechugas. dime q ase cada uno cortico' }], expected: 'Rita repairs radios; Oscar grows lettuce; brief.' },
];
const report = {
  started: new Date().toISOString(),
  method: 'Paired local CPU A/B, production conversation builder and typo normalizer, seven held-out user scenarios, two seeds, alternating order. Human review required; no answers injected into prompts.',
  model, modelHash, seeds: [42, 197], instruction, cases,
  sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 220 },
  results: [], errors: [],
};
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4211', origin = `http://127.0.0.1:${port}`;
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m', model, '--host', '127.0.0.1', '--port', port, '--api-key', id, '-c', '8192', '-b', '128', '-ub', '64', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja'], { windowsHide: true, stdio: 'ignore' });
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${id}` };
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) throw Error(`Inference server exited with ${server.exitCode}`);
    if (await fetch(`${origin}/health`, { headers }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw Error('Inference server startup timed out.');

  for (const [caseIndex, scenario] of cases.entries()) for (const seed of report.seeds) {
    const variants = (caseIndex + seed) % 2 ? ['candidate', 'current'] : ['current', 'candidate'];
    for (const variant of variants) {
      let messages = normalizeConversationForModel(buildMessages({ messages: scenario.messages }));
      if (variant === 'candidate') messages = messages.map((message, index) => index === 0 && message.role === 'system' ? { ...message, content: `${message.content} ${instruction}` } : message);
      const start = Date.now();
      const response = await fetch(`${origin}/v1/chat/completions`, {
        method: 'POST', headers, signal: AbortSignal.timeout(120000),
        body: JSON.stringify({ messages, ...report.sampling, seed, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }),
      });
      if (!response.ok) throw Error(await response.text());
      const data = await response.json();
      const row = { case: scenario.id, expected: scenario.expected, seed, variant, answer: data.choices[0].message.content, ms: data.timings?.predicted_ms ?? Date.now() - start, tokens: data.usage?.completion_tokens ?? null, finish: data.choices[0].finish_reason };
      report.results.push(row);
      await writeFile(output, JSON.stringify(report, null, 2));
      console.log(JSON.stringify({ case: row.case, seed, variant, ms: row.ms, tokens: row.tokens, finish: row.finish }));
    }
  }
  report.completed = new Date().toISOString();
} catch (error) {
  report.errors.push(error.message);
  throw error;
} finally {
  server.kill();
  await writeFile(output, JSON.stringify(report, null, 2));
}
