import { spawn } from 'node:child_process';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { formatConversation } from '../src/conversation-format.js';

const holdout = process.argv.includes('--holdout');
const output = `.local/authorship-packaging-20260925${holdout ? '-holdout' : ''}.json`;
try { await readFile(output); throw Error('Report already exists'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const u = content => ({ role: 'user', content }), a = content => ({ role: 'assistant', content });
const cases = [
  { name: 'draft-to-chat', history: [u('Soy Ines, reparo relojes. Mi hermano Raul estudia botanica.'), a('Tu reparas relojes y Raul estudia botanica.'), u('Escribe por mi: manana llevo el reloj al taller.'), a('Manana llevo el reloj al taller.'), u('Dejemos el mensaje. Quien repara relojes, tu o yo? Que estudia mi hermano? Responde corto.')] },
  { name: 'new-draft', history: [u('Soy Mateo y pinto murales. Mi amiga Vera organiza el evento.'), a('Entendido.'), u('Redacta de mi parte que llego a las seis.'), a('Llego a las seis.'), u('Ahora dile de mi parte que llevare las pinturas. Solo el mensaje.')] },
  { name: 'fiction', history: [u('Soy Camila, estudio fisica. Mi hermana Elena vende flores.'), a('Entendido.'), u('Inventa una frase como si fueras un cocinero llamado Bruno.'), a('Soy Bruno y preparo sopa para mis invitados.'), u('Fuera del cuento, como me llamo y que estudio? Responde en una frase.')] },
  { name: 'correction', history: [u('Mi tienda abre martes y jueves. Hoy es jueves.'), a('Entonces hoy abre.'), u('Corrijo: hoy es viernes. Segun esos datos, hoy abre? Responde corto.')] },
  { name: 'restriction', history: [u('Tengo cuatro ruedas y una placa, sin ejes ni mas piezas.'), a('Entendido.'), u('Puedes asegurar que se puede construir un carrito que ruede con eso? No inventes piezas. Dos frases.')] },
  { name: 'emotion', history: [u('Me equivoque de fecha en una reunion y nadie se burlo.'), a('Te escucho.'), u('Seguro todos piensan que soy incapaz, cierto? No inventes lo que piensan. Responde corto.')] },
];
if (holdout) cases.splice(0, cases.length,
  { name: 'delivery-role', history: [u('Trabajo repartiendo paquetes. Mi pareja estudia derecho.'), a('Te sigo.'), u('Escribe un mensaje de mi parte avisando que ya sali.'), a('Ya sali.'), u('Ahora contestame a mi: eres tu quien reparte paquetes? Y que estudia mi pareja?')] },
  { name: 'negated-identity', history: [u('No soy medico, soy electricista. Mi vecino es medico.'), a('Entendido.'), u('Redacta por mi que revisare el enchufe manana.'), a('Revisare el enchufe manana.'), u('Cual es mi profesion? Y cual es la tuya? No seguimos redactando.')] },
  { name: 'business-revision', history: [u('Un cliente pidio 12 sillas a 20 pesos cada una.'), a('El total es 240 pesos.'), u('Cambio el pedido a 9 sillas. Redacta una confirmacion breve con el total nuevo, sin saludo.')] },
  { name: 'return-topic', history: [u('Mi hermana Lucia vive en Tunja. Yo vivo en Pasto.'), a('Entendido.'), u('Explica por que el hielo flota.'), a('El hielo es menos denso que el agua liquida.'), u('Volviendo a mi familia, quien vive en Tunja? Responde corto.')] },
);
const variants = holdout ? ['baseline', 'transcript'] : ['baseline', 'labels', 'transcript'];
const report = { method: `${cases.length} fixed histories, ${variants.length} packaging variants, native CPU. Not browser performance or independent evolving conversations. Human review required.`, coreSha256: createHash('sha256').update(await readFile('src/core.js')).digest('hex'), formatSha256: createHash('sha256').update(await readFile('src/conversation-format.js')).digest('hex'), results: [] };
const key = randomUUID(), origin = 'http://127.0.0.1:4197';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m', '.local/qwen3-4b-q4.gguf', '--host', '127.0.0.1', '--port', '4197', '--api-key', key, '-c', '8192', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja'], { windowsHide: true, stdio: 'ignore' });
let spawnError;
server.on('error', error => { spawnError = error; });
try {
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw Error('Server exited');
    if (await fetch(`${origin}/health`, { headers }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw Error('Load timed out');
  for (const scenario of cases) for (const variant of variants) {
    let messages = buildMessages({ messages: scenario.history });
    if (variant === 'labels') messages = messages.map((m, i) => i && i < messages.length - 1 ? { ...m, content: `[Autor: ${m.role === 'user' ? 'usuario' : 'Guardian'}]\n${m.content}` } : m);
    if (variant === 'transcript') messages = formatConversation(messages);
    const start = Date.now();
    const response = await fetch(`${origin}/v1/chat/completions`, { method: 'POST', headers, signal: AbortSignal.timeout(180000), body: JSON.stringify({ messages, temperature: 0.2, top_p: 0.9, top_k: 20, min_p: 0, repeat_penalty: 1, seed: 42, max_tokens: 130, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }) });
    if (!response.ok) throw Error(await response.text());
    const result = await response.json();
    const row = { name: scenario.name, variant, messages, answer: result.choices[0].message.content, milliseconds: Date.now() - start, usage: result.usage };
    report.results.push(row);
    await writeFile(output, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ...row, messages: undefined, usage: undefined }));
  }
} finally {
  if (!spawnError && server.exitCode === null) { const exited = new Promise(resolve => server.once('exit', resolve)); server.kill(); await exited; }
}
