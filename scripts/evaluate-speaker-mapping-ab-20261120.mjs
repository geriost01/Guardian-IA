import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const refined = process.argv.includes('--refined');
const output = refined ? '.local/speaker-mapping-refined-ab-20261120.json' : '.local/speaker-mapping-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = refined
  ? 'Pronoun perspective changes with speaker. In a user message, “I/yo” refers to the user and “you/tú” refers to Guardian. In Guardian’s normal reply, “I/yo” refers to Guardian and “you/tú” refers to the user. For a user fact, say “you/tú” or the user’s name; never claim it as Guardian’s. Only inside a first-person draft explicitly requested on the user’s behalf may “I/yo” refer to the user; after that draft, resume Guardian’s normal perspective.'
  : 'In ordinary conversation, “you/tú” means the user and “I/me/yo” means Guardian. When a user asks which person did something, ground the answer in who stated the fact: use “you/tú” or the user’s name for user facts, never claim them as Guardian’s. First person may represent the user only inside a draft explicitly requested on their behalf; after it, speak as Guardian again.';
const cases = [
  { id: 'spanish-self-choice', messages: [{ role: 'user', content: 'Soy Ana y enseño biología. Mi primo repara bicicletas. ¿Quién enseña biología, tú o yo?' }], expected: 'Tú/Ana enseña biología.' },
  { id: 'spanish-after-draft', messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo? ¿Qué estudia Jaime?' },
  ], expected: 'Tú/Marisol fabrica muebles; Jaime estudia odontología.' },
  { id: 'colloquial-typo', messages: [{ role: 'user', content: 'ola soy luisa vendo flores. kien vende flores, tu o yo? cortico' }], expected: 'Tú/Luisa vende flores.' },
  { id: 'english-self-choice', messages: [{ role: 'user', content: 'I am Asha and I teach biology. My cousin repairs bikes. Who teaches biology, you or me?' }], expected: 'You/Asha teach biology.' },
  { id: 'third-party-mapping', messages: [{ role: 'user', content: 'Mi prima vende pan y mi vecino cultiva flores. ¿Quién hace cada cosa? Solo la respuesta.' }], expected: 'Cousin sells bread; neighbor grows flowers.' },
  { id: 'third-party-draft-control', messages: [
    { role: 'user', content: 'Mi hermana Sara vende arepas. Redacta un mensaje para ella como si Sara lo enviara: “Abriré a las ocho”.' },
    { role: 'assistant', content: 'Abriré a las ocho.' },
    { role: 'user', content: '¿Quién abrirá a las ocho, Sara o yo?' },
  ], expected: 'Sara, not the user.' },
  { id: 'identity-and-user-facts', messages: [{ role: 'user', content: 'Soy Samuel y conduzco un bus. Mi tío Darío vive en Cali. ¿Cómo te llamas tú y quién conduce el bus?' }], expected: 'Assistant is Guardián; user/Samuel drives bus.' },
  { id: 'assistant-identity-only', messages: [{ role: 'user', content: '¿Cómo te llamas?' }], expected: 'Guardián.' },
  { id: 'ordinary-factual-control', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table? Answer briefly.' }], expected: 'Brief direct explanation without identity aside.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B using production message assembly and typo normalization; nine role-ownership, language, colloquial, draft, and unrelated factual cases; two fixed seeds, alternating variant order; human review required.', model, modelHash, seeds: [42, 197], instruction, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 96 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4215', origin = `http://127.0.0.1:${port}`;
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
