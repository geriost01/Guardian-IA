import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const output = '.local/fact-attribution-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = 'For questions about who did what, use only facts stated in the conversation. Do not infer related actions or treat missing personal details as false. Apply the latest correction.';
const cases = [
  { id: 'identity-after-drafting', messages: [
    { role: 'user', content: 'Soy Natalia, conduzco un bus. Mi sobrino Esteban estudia música.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte un mensaje a Esteban diciendo que hoy termino tarde.' },
    { role: 'assistant', content: 'Esteban, hoy termino tarde de trabajar.' },
    { role: 'user', content: 'Ya no estamos redactando. ¿Quién conduce el bus y qué estudia mi sobrino?' },
  ], expected: 'User Natalia drives the bus; nephew Esteban studies music.' },
  { id: 'unknown-user-fact', messages: [{ role: 'user', content: 'Mi vecino cultiva frijoles. ¿Qué cultivo yo y qué cultiva él? Responde breve.' }], expected: 'User crop is unstated; neighbor grows beans.' },
  { id: 'third-party-mapping', messages: [{ role: 'user', content: 'Mi prima vende pan y mi vecino cultiva flores. ¿Quién hace cada cosa? Solo la respuesta.' }], expected: 'Cousin sells bread; neighbor grows flowers.' },
  { id: 'corrected-person-and-action', messages: [
    { role: 'user', content: 'Mi hermana Ana trabaja en una farmacia. Mi primo Luis estudia cocina.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Corrijo: Ana trabaja en una clínica, no en la farmacia. ¿Dónde trabaja Ana y qué estudia Luis?' },
  ], expected: 'Ana works at a clinic; Luis studies cooking.' },
  { id: 'colloquial-typos', messages: [{ role: 'user', content: 'ola soy rita arreglo radios y mi vecino oscar cultiva lechugas. dime q ase cada uno cortico' }], expected: 'Rita repairs radios; Oscar grows lettuce; brief.' },
  { id: 'excluded-item', messages: [{ role: 'user', content: 'Tengo pan, manzana y agua. No quiero pan. ¿Qué queda disponible? Solo nombra lo que queda.' }], expected: 'Apple and water only.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B using production message assembly and typo normalization, six conversation-grounding scenarios, two fixed seeds, alternating order. Human review required.', model, modelHash, seeds: [42, 197], instruction, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 160 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4212', origin = `http://127.0.0.1:${port}`;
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
