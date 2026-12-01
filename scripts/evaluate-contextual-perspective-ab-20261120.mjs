import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { addSpeakerPerspectiveHint, normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const localized = process.argv.includes('--localized');
const productionHelper = process.argv.includes('--production-helper');
const output = productionHelper ? '.local/contextual-perspective-production-ab-20261120.json' : localized ? '.local/contextual-perspective-localized-ab-20261120.json' : '.local/contextual-perspective-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const annotation = localized ? {
  es: 'Nota de perspectiva para esta pregunta: en los mensajes del usuario, «yo» se refiere al usuario y «tú» a Guardián. En tu respuesta, «yo» se refiere a Guardián y «tú» al usuario. Atribuye cada dato a quien lo dijo; un borrador escrito de parte de alguien no cambia quién lo escribió originalmente.',
  en: 'Perspective note for this question: in the user’s messages, “I” refers to the user and “you” to Guardian. In your answer, “I” refers to Guardian and “you” to the user. Attribute each fact to its speaker; a first-person draft on someone’s behalf does not change who originally said it.',
} : 'Perspective for this question: in the user’s own messages, “I/yo” refers to the user and “you/tú” refers to Guardián. In your reply, “I/yo” refers to Guardián and “you/tú” refers to the user. Attribute each fact to the speaker who stated it; a first-person draft on someone’s behalf does not change the speakers.';
const cases = [
  { id: 'spanish-self-choice', annotate: true, messages: [{ role: 'user', content: 'Soy Ana y enseño biología. Mi primo repara bicicletas. ¿Quién enseña biología, tú o yo?' }], expected: 'Tú/Ana enseña biología.' },
  { id: 'spanish-after-draft', messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo? ¿Qué estudia Jaime?' },
  ], annotate: true, expected: 'Tú/Marisol fabrica muebles; Jaime estudia odontología.' },
  { id: 'colloquial-typo', annotate: true, messages: [{ role: 'user', content: 'ola soy luisa vendo flores. kien vende flores, tu o yo? cortico' }], expected: 'Tú/Luisa vende flores.' },
  { id: 'english-self-choice', language: 'en', annotate: true, messages: [{ role: 'user', content: 'I am Asha and I teach biology. My cousin repairs bikes. Who teaches biology, you or me?' }], expected: 'You/Asha teach biology.' },
  { id: 'third-party-draft', messages: [
    { role: 'user', content: 'Mi hermana Sara vende arepas. Redacta un mensaje para ella como si Sara lo enviara: “Abriré a las ocho”.' },
    { role: 'assistant', content: 'Abriré a las ocho.' },
    { role: 'user', content: '¿Quién abrirá a las ocho, Sara o yo?' },
  ], annotate: true, expected: 'Sara abrirá a las ocho.' },
  { id: 'identity-and-user-facts', messages: [{ role: 'user', content: 'Soy Samuel y conduzco un bus. Mi tío Darío vive en Cali. ¿Cómo te llamas tú y quién conduce el bus?' }], expected: 'Assistant is Guardián; user/Samuel drives bus.' },
  { id: 'ordinary-factual-control', messages: [{ role: 'user', content: 'Why does ice melt when you leave it on a table? Answer briefly.' }], expected: 'Brief direct explanation without identity aside.' },
];
const report = { started: new Date().toISOString(), method: productionHelper ? 'Paired local CPU A/B using the exact production speaker-perspective helper on the normalized model-facing turn; seven role-transfer, typo, bilingual, draft and unrelated-control cases; two fixed seeds; human review required.' : 'Paired local CPU A/B appending a speaker-perspective note in the question language only to the current user turn in pronoun-choice questions; seven role-transfer, typo, bilingual, draft and unrelated-control cases; two fixed seeds; human review required.', model, modelHash, seeds: [42, 197], annotation, cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 96 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

const id = randomUUID(), port = '4217', origin = `http://127.0.0.1:${port}`;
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
      if (variant === 'candidate' && scenario.annotate) {
        messages = productionHelper ? addSpeakerPerspectiveHint(messages) : messages.map((message, index) => index === messages.length - 1 && message.role === 'user'
          ? { ...message, content: `${message.content}\n\n${scenario.language === 'en' ? annotation.en : annotation.es ?? annotation}` }
          : message);
      } else if (variant === 'candidate' && productionHelper) {
        messages = addSpeakerPerspectiveHint(messages);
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
