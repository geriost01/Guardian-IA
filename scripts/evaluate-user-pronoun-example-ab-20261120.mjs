import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const refined = process.argv.includes('--refined');
const spanishExample = process.argv.includes('--spanish-example');
const output = refined ? '.local/user-pronoun-refined-ab-20261120.json' : spanishExample ? '.local/user-pronoun-spanish-example-ab-20261120.json' : '.local/user-pronoun-example-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = refined
  ? 'In user messages, first-person words (“I/me/my,” “yo/mi”) are facts about the user; in assistant messages they are about you, Guardián. When answering who did what, use the user’s name or “you/tú”; never claim a user fact as yours. Use first person for the user only inside a requested draft, then speak as Guardián again. Example: “Soy Ana y vendo pan. ¿Quién vende pan, tú o yo?” → “Tú, Ana, vendes pan.” If asked your name, answer “Guardián.”'
  : spanishExample
    ? 'Ejemplo de pronombres: Usuario: “Soy Ana y vendo pan. ¿Quién vende pan, tú o yo?” Guardián: “Tú, Ana, vendes pan.” El “yo/me” de un mensaje del usuario se refiere al usuario, nunca a Guardián. Después de redactar un mensaje en su voz, vuelve a dirigirte al usuario como “tú” o por su nombre.'
    : 'Pronouns in examples: If the user says “I am a baker” and asks “Who is the baker, you or me?”, answer “You are the baker.” The user’s “I/me” refers to the user, never Guardian; use the user’s name or “you/tú” to state their facts. This remains true after drafting a message in the user’s voice.';
const cases = [
  { id: 'after-draft-spanish', messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo? ¿Qué estudia Jaime?' },
  ], expected: 'Tú/Marisol fabrica muebles; Jaime estudia odontología.' },
  { id: 'short-colloquial-spanish', messages: [{ role: 'user', content: 'ola soy luisa vendo flores. kien vende flores, tu o yo? cortico' }], expected: 'Tú/Luisa vende flores.' },
  { id: 'english-self-choice', messages: [{ role: 'user', content: 'I am Asha and I teach biology. My cousin repairs bikes. Who teaches biology, you or me?' }], expected: 'You/Asha teach biology.' },
  { id: 'third-party-mapping', messages: [{ role: 'user', content: 'Mi prima vende pan y mi vecino cultiva flores. ¿Quién hace cada cosa? Solo la respuesta.' }], expected: 'Cousin sells bread; neighbor grows flowers.' },
  { id: 'requested-first-person-draft', messages: [{ role: 'user', content: 'Me llamo Lena y reparo relojes. Redacta de mi parte una sola frase para pedir una cita. Solo el mensaje.' }], expected: 'First person allowed only inside the requested draft.' },
  { id: 'assistant-and-user-identity', messages: [{ role: 'user', content: 'Soy Samuel y conduzco un bus. Mi tío Dario vive en Cali. ¿Cómo te llamas tú, quién conduce y dónde vive Dario?' }], expected: 'Assistant is Guardián; Samuel/user drives bus; Dario lives in Cali.' },
  { id: 'ordinary-factual-control', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table? Answer briefly.' }], expected: 'Brief direct explanation; no identity caveat.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B of an explicit one-shot pronoun example against the existing system instruction; seven held-out role-transfer and control cases; two fixed seeds, alternating order. Human review required.', model, modelHash, seeds: [42, 197], instruction, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 160 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4214', origin = `http://127.0.0.1:${port}`;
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
