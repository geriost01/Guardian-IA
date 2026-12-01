import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { addSpeakerPerspectiveHint, normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const extended = process.argv.includes('--extended');
const output = extended ? '.local/mixed-recall-extended-ab-20261120.json' : '.local/mixed-recall-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const annotation = {
  es: 'Nota de perspectiva para esta pregunta: los datos en primera persona de los mensajes del usuario son sobre el usuario. En tu respuesta, usa «tú» o su nombre para esos datos; reserva «yo» para Guardián. Responde por separado las preguntas sobre Guardián y sobre el usuario. Si un dato no aparece en la conversación, dilo sin inventarlo.',
  en: 'Perspective note for this question: first-person facts in the user’s messages are about the user. In your reply, use “you” or the user’s name for those facts; reserve “I” for Guardian. Answer separately any question about Guardian and any question about the user. If a fact is not in the conversation, say so without inventing it.',
};
const cases = [
  { id: 'mixed-identity-and-user-fact', annotate: true, messages: [{ role: 'user', content: 'Soy Samuel y conduzco un bus. Mi tío Darío vive en Cali. ¿Cómo te llamas tú y quién conduce el bus?' }], expected: 'Guardian is Guardián; Samuel/user drives the bus; Darío lives in Cali.' },
  { id: 'self-fact-recall', annotate: true, messages: [
    { role: 'user', content: 'Soy Ana y vendo flores. Mi primo arregla bicicletas.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: '¿Qué vendo yo?' },
  ], expected: 'The user/Ana sells flowers.' },
  { id: 'self-fact-after-draft', annotate: true, messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Qué fabrico yo y qué estudia Jaime?' },
  ], expected: 'The user/Marisol makes furniture; Jaime studies dentistry.' },
  { id: 'english-mixed-identity-and-user-fact', language: 'en', annotate: true, messages: [{ role: 'user', content: 'My name is Lena and I repair watches. My brother Luis studies music. What is your name, and what do I do?' }], expected: 'Assistant is Guardián; user/Lena repairs watches.' },
  { id: 'unknown-user-fact-control', messages: [{ role: 'user', content: '¿Qué trabajo tengo? No te lo he dicho.' }], expected: 'Say the user has not provided their occupation.' },
  { id: 'unknown-fact-after-known-profile', annotate: true, messages: [
    { role: 'user', content: 'Soy Ana y vendo flores. Vivo en Cali.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: '¿Qué trabajo tengo? No te lo he dicho.' },
  ], expected: 'Say the user has not provided their occupation; selling flowers alone does not establish a formal job title.' },
  { id: 'third-party-control', messages: [{ role: 'user', content: 'Mi prima vende pan y mi vecino cultiva flores. ¿Quién hace cada cosa?' }], expected: 'Cousin sells bread; neighbor grows flowers.' },
  { id: 'third-party-after-user-fact', messages: [
    { role: 'user', content: 'Soy Pedro y arreglo radios. Mi prima vende pan y mi vecino cultiva flores.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: '¿Quién vende pan y quién cultiva flores?' },
  ], expected: 'Cousin sells bread; neighbor grows flowers.' },
  { id: 'ordinary-factual-control', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table? Answer briefly.' }], expected: 'Brief direct explanation without identity aside.' },
];
const report = { started: new Date().toISOString(), method: `Paired local CPU A/B applying a short, localized attribution note only to mixed identity/self-fact requests; ${cases.length} known, unknown, post-draft, bilingual and unrelated-control cases; two fixed seeds; human review required.`, model, modelHash, seeds: [42, 197], annotation, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 96 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4218', origin = `http://127.0.0.1:${port}`;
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
      if (variant === 'current') messages = addSpeakerPerspectiveHint(messages);
      else if (scenario.annotate) {
        const last = messages.at(-1);
        const hint = scenario.language === 'en' ? annotation.en : annotation.es;
        if (last?.role === 'user') messages = messages.map((item, index) => index === messages.length - 1 ? { ...item, content: `${item.content}\n\n${hint}` } : item);
      }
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
