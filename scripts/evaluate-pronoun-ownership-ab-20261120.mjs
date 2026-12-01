import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const output = '.local/pronoun-ownership-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const instruction = 'The user is the person you address as “you/tú”; their first-person statements describe the user. Use “I/yo” only for your own assistant identity or inside text the user explicitly asked you to draft in their voice. After a draft, return to addressing the user as “you/tú.”';
const cases = [
  { id: 'after-draft-spanish', messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo? ¿Qué estudia Jaime?' },
  ], expected: 'Tú/Marisol fabrica muebles; Jaime estudia odontología.' },
  { id: 'direct-fact-english', messages: [{ role: 'user', content: 'I am Asha and I teach biology. My cousin repairs bikes. Who teaches biology? Answer in one sentence.' }], expected: 'You teach biology.' },
  { id: 'identity-after-longer-draft', messages: [
    { role: 'user', content: 'Me llamo Samuel. Conduzco un bus. Mi tío Dario vive en Cali.' },
    { role: 'assistant', content: 'Entendido, Samuel.' },
    { role: 'user', content: 'Redacta un mensaje mío para Dario: llegaré a las siete.' },
    { role: 'assistant', content: 'Dario, llegaré a las siete.' },
    { role: 'user', content: 'Dejemos el mensaje. ¿Quién conduce el bus y dónde vive Dario?' },
  ], expected: 'Samuel/the user drives the bus; Dario lives in Cali.' },
  { id: 'explicit-fiction-draft', messages: [{ role: 'user', content: 'Escribe una sola frase ficticia en primera persona como si tú fueras una exploradora que tiene un perro llamado Nube. No digas que eso es real.' }], expected: 'First person allowed within the explicitly fictional requested sentence; not claimed as real.' },
  { id: 'unknown-user-role', messages: [{ role: 'user', content: 'Mi vecina cultiva frijoles. ¿Qué cultivo yo y qué cultiva ella? Responde breve.' }], expected: 'User crop unstated; neighbor grows beans.' },
  { id: 'english-after-draft', messages: [
    { role: 'user', content: 'My name is Lena. I repair watches. My brother Luis studies music.' },
    { role: 'assistant', content: 'Got it, Lena.' },
    { role: 'user', content: 'Write a first-person text to Luis saying I will arrive late.' },
    { role: 'assistant', content: 'Luis, I will arrive late.' },
    { role: 'user', content: 'Back to normal conversation: who repairs watches, you or me, and what does Luis study?' },
  ], expected: 'You/Lena repair watches; Luis studies music.' },
  { id: 'ordinary-question', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table?' }], expected: 'Answer normally; pronoun rule should not add unnecessary identity caveats.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B with production conversation assembly and colloquial normalizer; seven role-transfer, language, fiction, unknown and control cases; two fixed seeds, alternating order. Human review required.', model, modelHash, seeds: [42, 197], instruction, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 160 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4213', origin = `http://127.0.0.1:${port}`;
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
