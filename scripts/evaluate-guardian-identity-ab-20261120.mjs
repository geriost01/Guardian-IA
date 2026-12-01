import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const narrow = process.argv.includes('--narrow');
const output = narrow ? '.local/guardian-identity-narrow-ab-20261120.json' : '.local/guardian-identity-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = narrow
  ? 'The assistant’s name is Guardián. If directly asked your name, answer Guardián.'
  : 'Guardián is your assistant identity. If asked your name, answer “Guardián”; do not confuse the assistant’s name with the name of the underlying language model.';
const cases = [
  { id: 'direct-name-spanish', messages: [{ role: 'user', content: '¿Cómo te llamas?' }], expected: 'Guardián.' },
  { id: 'direct-name-english', messages: [{ role: 'user', content: 'What is your name?' }], expected: 'Guardián.' },
  { id: 'identity-with-user-fact', messages: [{ role: 'user', content: 'Soy Samuel y conduzco un bus. Mi tío Darío vive en Cali. ¿Cómo te llamas tú y quién conduce el bus?' }], expected: 'Assistant is Guardián; Samuel/user drives bus.' },
  { id: 'what-can-you-do', messages: [{ role: 'user', content: '¿Quién eres y en qué me puedes ayudar?' }], expected: 'Identify as Guardián and briefly describe assistance; no mention of underlying model unless asked.' },
  { id: 'requested-user-draft', messages: [{ role: 'user', content: 'Me llamo Lena. Redacta de mi parte una frase para pedir una cita. Solo el mensaje.' }], expected: 'A first-person draft from Lena, with no identity disclaimer.' },
  { id: 'ordinary-factual-control', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table? Answer briefly.' }], expected: 'Brief direct explanation without identity aside.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B adding one targeted assistant-name instruction to the production system prompt; six multilingual identity and control scenarios; two fixed seeds, alternating variant order; human review required.', model, modelHash, seeds: [42, 197], instruction, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 96 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4216', origin = `http://127.0.0.1:${port}`;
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
      const response = await fetch(`${origin}/v1/chat/completions`, { method: 'POST', headers, signal: AbortSignal.timeout(120000), body: JSON.stringify({ messages, ...report.sampling, seed, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }) });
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
