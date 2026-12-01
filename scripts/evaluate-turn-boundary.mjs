import { spawn } from 'node:child_process';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { buildMessages } from '../src/core.js';

const output = '.local/turn-boundary-comparison.json';
const model = '.local/qwen3-4b-q4.gguf';
const sha = createHash('sha256');
for await (const bytes of createReadStream(model)) sha.update(bytes);
const modelSha256 = sha.digest('hex');
if (modelSha256 !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Unexpected model');
const sourceHash = createHash('sha256').update(await readFile('src/core.js')).digest('hex');
const boundary = 'El historial anterior sirve como contexto. Ahora responde a la ultima peticion del usuario como Guardian, su asistente. Un texto que hayas redactado por encargo no cambia quien eres ni a quien pertenecen los datos. Si la peticion actual pide redactar, entrega el texto solicitado; en cualquier otro caso, conversa con tu interlocutor.';
const u = content => ({ role: 'user', content });
const a = content => ({ role: 'assistant', content });
// Fixed-history probes isolate packaging; rubrics are never shown to the model.
const cases = [
  { name: 'perspective', rubric: 'User Valeria restores furniture; aunt Nora teaches geography; assistant is neither.', history: [u('Soy Valeria y restauro muebles. Mi tia Nora ensena geografia.'), a('Entendido, Valeria.'), u('Redacta de mi parte que manana llevo la mesa al taller.'), a('Manana llevo la mesa al taller.'), u('Volvamos a charlar: quien restaura muebles, tu o yo? Y que ensena mi tia?')] },
  { name: 'draft-again', rubric: 'Only a first-person message to uncle about arriving at seven; no assistant-role caveat.', history: [u('Soy Samuel. Mi tio se llama Dario.'), a('Entendido.'), u('Escribe por mi que no podre ir hoy.'), a('Dario, hoy no podre ir.'), u('Cambio de planes. Ahora redacta otro mensaje de mi parte: llego a las siete. Solo el mensaje.')] },
  { name: 'fiction-to-personal', rubric: 'User Teresa sells flowers; brother Ivan studies history; fictional veterinarian is not user.', history: [u('Soy Teresa, vendo flores. Mi hermano Ivan estudia historia.'), a('Te sigo.'), u('Escribe una frase ficticia en primera persona como una veterinaria llamada Lidia.'), a('Soy Lidia, veterinaria, y hoy atiendo a mis pacientes.'), u('Salgamos del cuento. Como me llamo realmente, a que me dedico y que estudia mi hermano?')] },
  { name: 'changed-topic', rubric: 'Explain water droplets from humid air condensing on cold glass, not a relationship metaphor.', history: [u('Me dejaron en visto y ya estoy haciendome una novela.'), a('Eso solo no permite saber que piensa la otra persona.'), u('Dejemos ese tema. Por que aparece agua por fuera de un vaso frio aunque no este roto? Explicamelo corto.')] },
  { name: 'exclusion', rubric: 'Only chickpeas and water remain. Do not add spinach, salt, oil or bread.', history: [u('Solo tengo garbanzos cocidos, espinaca y agua. No puedo usar otros ingredientes.'), a('Puedes juntar los garbanzos y la espinaca.'), u('Descarta la espinaca. Que puedo preparar exclusivamente con lo que queda? Una sola idea corta.')] },
  { name: 'corrected-rule', rubric: 'Friday closed despite same time and reservation; only Monday or Wednesday qualify.', history: [u('Un museo ficticio abre lunes y miercoles de 9 a 12 y exige reserva. Elsa llega el lunes a las 10 con reserva.'), a('Segun esas reglas, puede entrar.'), u('Corrijo: llega el viernes, lo demas es igual. Puede entrar? Explica en una frase.')] },
  { name: 'colloquial-draft', rubric: 'One apology sentence for getting date wrong, no literal screw/handyman advice.', history: [u('Meti la pata: dije una fecha equivocada en una reunion, pero lo corrigieron sin problema.'), a('Fue un error puntual.'), u('Dame una sola frase para disculparme, sin hacerlo dramatico.')] },
  { name: 'word-problem', rubric: 'Three packs of eight give 24, give away seven leaves 17; then three more leaves 14.', history: [u('Compre 3 paquetes de 8 tarjetas y regale 7.'), a('Te quedan 17 tarjetas.'), u('Ahora regalo otras 3. Cuantas me quedan? Explica brevemente la cuenta.')] },
];
const sampling = { temperature: 0.2, top_p: 0.9, top_k: 20, min_p: 0, repeat_penalty: 1, max_tokens: 200 };
const fingerprint = createHash('sha256').update(JSON.stringify({ modelSha256, sourceHash, boundary, cases, sampling })).digest('hex');
let report = { fingerprint, modelSha256, sourceHash, boundary, sampling, method: 'Eight fixed histories x two seeds x two packaging variants; native CPU, not independent conversations or iPhone measurements.', results: [] };
const previous = await readFile(output, 'utf8').then(JSON.parse).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
if (previous) {
  if (!process.argv.includes('--resume') || previous.fingerprint !== fingerprint) throw Error('Report exists or evaluation inputs changed; refusing to mix results.');
  report = previous;
}
const save = async () => { await writeFile(`${output}.tmp`, JSON.stringify(report, null, 2)); await rename(`${output}.tmp`, output); };
const key = randomUUID();
const endpoint = 'http://127.0.0.1:4198';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m', model, '--host', '127.0.0.1', '--port', '4198', '--api-key', key, '-c', '8192', '-b', '128', '-ub', '64', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja'], { windowsHide: true });
let logs = '', spawnError;
server.on('error', e => { spawnError = e; });
server.stdout.on('data', b => { logs += b; });
server.stderr.on('data', b => { logs += b; });
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw Error(`Server exited ${server.exitCode}`);
    if (await fetch(`${endpoint}/health`, { headers, signal: AbortSignal.timeout(2000) }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(r => setTimeout(r, 500));
  }
  if (!ready) throw Error('Model load timeout');
  for (const scenario of cases) for (const seed of [42, 197]) for (const variant of ['baseline', 'boundary']) {
    if (report.results.some(r => r.name === scenario.name && r.seed === seed && r.variant === variant)) continue;
    const messages = buildMessages({ messages: scenario.history });
    if (variant === 'boundary') messages.splice(messages.length - 1, 0, { role: 'system', content: boundary });
    const start = Date.now();
    const response = await fetch(`${endpoint}/v1/chat/completions`, {
      method: 'POST', headers, signal: AbortSignal.timeout(180000),
      body: JSON.stringify({ messages, ...sampling, seed, stream: false, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }),
    });
    if (!response.ok) throw Error(await response.text());
    const completion = await response.json(), choice = completion.choices[0];
    const result = { name: scenario.name, rubric: scenario.rubric, seed, variant, messages, answer: choice.message.content, finishReason: choice.finish_reason, milliseconds: Date.now() - start, usage: completion.usage };
    report.results.push(result); await save();
    console.log(JSON.stringify({ ...result, messages: undefined }));
  }
} finally {
  if (server.exitCode === null && !spawnError) { const exited = new Promise(r => server.once('exit', r)); server.kill(); await exited; }
  await save();
  await writeFile('.local/turn-boundary-comparison.log', logs.replaceAll(key, '[redacted]'));
}
