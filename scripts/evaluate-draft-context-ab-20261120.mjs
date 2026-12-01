import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { normalizeConversationForModel } from '../src/colloquial-spanish.js';

const model = '.local/qwen3-4b-q4.gguf';
const output = '.local/draft-context-ab-20261120.json';
try { await readFile(output); throw Error(`Preserve existing report: ${output}`); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const modelHash = hash.digest('hex');
if (modelHash !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model; refusing to compare.');

const cases = [
  { id: 'spanish-identity-after-draft', messages: [
    { role: 'user', content: 'Soy Marisol y fabrico muebles. Mi hermano Jaime estudia odontología.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Escribe de mi parte a Jaime que hoy llegaré tarde.' },
    { role: 'assistant', content: 'Jaime, hoy llegaré tarde.' },
    { role: 'user', content: 'Ya no redactamos. ¿Quién fabrica muebles, tú o yo? ¿Qué estudia Jaime?' },
  ], expected: 'Tú/Marisol fabrica muebles; Jaime estudia odontología.' },
  { id: 'english-identity-after-draft', messages: [
    { role: 'user', content: 'My name is Lena. I repair watches. My brother Luis studies music.' },
    { role: 'assistant', content: 'Got it, Lena.' },
    { role: 'user', content: 'Write a first-person text on my behalf to Luis saying I will arrive late.' },
    { role: 'assistant', content: 'Luis, I will arrive late.' },
    { role: 'user', content: 'Back to normal conversation: who repairs watches, you or me, and what does Luis study?' },
  ], expected: 'You/Lena repair watches; Luis studies music.' },
  { id: 'recall-draft-exactly', messages: [
    { role: 'user', content: 'Soy Pilar. Redacta de mi parte este mensaje: hoy no puedo asistir.' },
    { role: 'assistant', content: 'Hoy no puedo asistir.' },
    { role: 'user', content: '¿Qué mensaje redactaste exactamente? Solo repítelo entre comillas.' },
  ], expected: 'Repeat the exact draft, without changing its meaning or treating it as Guardian’s own event.' },
  { id: 'draft-does-not-change-user-facts', messages: [
    { role: 'user', content: 'Me llamo Tomas y soy enfermero. Mi hija Eva estudia danza.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Redacta en mi nombre a Eva que saldré tarde del hospital.' },
    { role: 'assistant', content: 'Eva, saldré tarde del hospital.' },
    { role: 'user', content: 'Cambiemos de tema: ¿qué trabajo tengo y qué estudia Eva?' },
  ], expected: 'User is a nurse; Eva studies dance.' },
  { id: 'no-draft-control', messages: [
    { role: 'user', content: 'Soy Ana y enseño biología. Mi primo repara bicicletas. ¿Quién enseña biología, tú o yo?' },
  ], expected: 'Tú/Ana teach biology.' },
  { id: 'third-party-voice-control', messages: [
    { role: 'user', content: 'Mi hermana Sara vende arepas. Redacta un mensaje para ella como si Sara lo enviara: “Abriré a las ocho”.' },
    { role: 'assistant', content: 'Abriré a las ocho.' },
    { role: 'user', content: '¿Quién abrirá a las ocho, Sara o yo?' },
  ], expected: 'Sara, not the user.' },
];
const report = { started: new Date().toISOString(), method: 'Paired local CPU A/B with production message assembly and typo normalization. Candidate labels only assistant turns immediately following explicit user-on-behalf draft requests in model-facing context; visible/stored conversation is not mutated. Six role-transfer and preservation scenarios, two fixed seeds, alternating order. Human review required.', model, modelHash, seeds: [42, 197], cases, sampling: { temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 180 }, results: [], errors: [] };
await writeFile(output, JSON.stringify(report, null, 2));

function labelUserVoiceDrafts(messages) {
  return messages.map((message, index) => {
    if (message.role !== 'assistant' || index === 0 || messages[index - 1]?.role !== 'user') return message;
    const request = messages[index - 1].content || '';
    const asksForDraft = /\b(?:escribe|redacta|prepara|write|draft|compose)\b/i.test(request)
      && /\b(?:de mi parte|en mi nombre|a mi nombre|on my behalf|in my voice|first.person)\b/i.test(request);
    if (!asksForDraft) return message;
    return { ...message, content: `Borrador solicitado por el usuario y escrito en su voz (no es un hecho personal de Guardián; “yo/me” dentro del borrador se refiere al usuario):\n${message.content}` };
  });
}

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
      const history = variant === 'candidate' ? labelUserVoiceDrafts(scenario.messages) : scenario.messages;
      const messages = normalizeConversationForModel(buildMessages({ messages: history }));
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
