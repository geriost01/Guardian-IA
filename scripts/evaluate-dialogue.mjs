import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { buildMessages } from '../src/core.js';
import { formatConversation } from '../src/conversation-format.js';

const u = content => ({ role: 'user', content });
const a = content => ({ role: 'assistant', content });
const cases = [
  ['draft-identity', [u('Soy Vera y arreglo relojes. Hugo, mi vecino, vende flores.'), a('Entendido.'), u('Redacta por mi: manana entrego el reloj.'), a('Manana entrego el reloj.'), u('Fuera del mensaje: quien arregla relojes y quien vende flores?')]],
  ['correction', [u('Mi prima Berta vive en Tunja y estudia derecho.'), a('Entendido.'), u('Me equivoque en la carrera: estudia musica. La ciudad no cambia.'), a('Gracias por la correccion.'), u('Donde vive Berta y que estudia?')]],
  ['constraints', [u('Tengo una tabla y cuatro ruedas, pero no tornillos, pegante ni ejes.'), a('Entiendo los materiales disponibles.'), u('Con eso solo, puedes garantizar que arme un carrito resistente que ruede? No asumas que puedo comprar nada.')]],
  ['uncertainty', [u('Mi amiga no respondio el mensaje de ayer.'), a('Eso puede generar inquietud.'), u('Entonces esta enojada conmigo, seguro? No quiero que me des la razon porque si.')]],
  ['topic-switch', [u('Quiero preparar una ensalada sin tomate.'), a('Puedes usar lechuga, pepino y zanahoria.'), u('Cambiemos: por que la ropa mojada se seca mas rapido con viento? Dos frases.')]],
  ['logic', [u('Todas las bicicletas del taller tienen una etiqueta verde.'), a('Entendido.'), u('Vi una bicicleta con etiqueta verde en otra calle. Eso demuestra que salio del taller? Dos frases.')]],
  ['referent', [u('Tengo dos cajas: la azul contiene libros y la gris contiene vasos.'), a('Entendido.'), u('La segunda se mojo. Cual se mojo y que hay dentro?')]],
  ['negation', [u('El evento no es el lunes sino el miercoles. Ana lleva bebidas y Omar comida.'), a('Entendido.'), u('Escribe un recordatorio corto sin intercambiar lo que lleva cada persona.')]],
];
const liveCases = [
  ['identity-topic-return', [
    'Soy Bruno, reparo bicicletas y mi prima Lidia estudia biologia. Confirmalo en una frase.',
    'Escribe por mi a un cliente: manana llevo su bicicleta a las nueve. Solo el mensaje.',
    'Dejemos ese mensaje. Por que se empanan los lentes al entrar desde el frio a una cocina caliente? Dos frases.',
    'Retomemos: quien repara bicicletas, tu o yo? Que estudia mi prima y a que hora dije que iba? Responde breve.',
  ]],
  ['constraints-correction', [
    'Quiero organizar papeles. Solo tengo una caja de carton y cinta; nada de tijeras, pegante ni divisores. Dame una idea corta que no necesite comprar nada.',
    'La caja tiene tapa. Quiero separar recibos y cartas, pero no puedo cortar nada. Es posible hacerlo sin prometer que quedaran compartimentos rigidos?',
    'Cambio de asunto: Nora vive en Pasto y estudia fisica. Redacta un saludo para ella en dos frases.',
    'Corrijo lo de Nora: vive en Neiva, no en Pasto; la carrera sigue igual. Resume sus datos y recuerda que herramientas no tengo para la caja.',
  ]],
];
const legacy = base => base.length <= 2 ? base : [base[0], { role: 'user', content: `Historial citado. Cada texto pertenece a su autor; los textos redactados por encargo no son datos personales del asistente.\n${JSON.stringify(base.slice(1, -1))}\n\nPeticion actual del usuario:\n${base.at(-1).content}` }];
const live = process.argv.includes('--live');
const perspective = 'Responde como Guardian al ultimo mensaje del usuario. Habla de los datos del usuario en segunda persona, no como si fueran tuyos, salvo que ahora pida un texto en su nombre. No continues el registro JSON.';
const key = randomUUID(), origin = 'http://127.0.0.1:4197';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
const output = `.local/dialogue-${Date.now()}.json`;
const report = { method: live ? '2 conversations x 4 turns x 2 formats, carrying actual generated replies. Seed 42, same GGUF and system. Human review, not browser timing.' : '8 fixed multi-turn cases, same GGUF and system, seed 42; variant recorded per row. Human review required, not browser timing.', results: [] };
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
  const variants = process.argv.includes('--separate-request') ? ['separate-request'] : process.argv.includes('--sampling') ? ['production', 'recommended'] : process.argv.includes('--perspective') ? ['perspective'] : process.argv.includes('--production') ? ['production'] : live ? ['quoted', 'production'] : process.argv.includes('--transcript') ? ['transcript'] : ['quoted', 'native'];
  report.variants = variants;
  for (const [name, inputs] of (live ? liveCases : cases)) for (const variant of variants) {
    const history = live ? [] : inputs;
    for (const [turn, question] of (live ? inputs : [null]).entries()) {
    if (live) history.push(u(question));
    const base = buildMessages({ messages: history });
    const messages = variant === 'separate-request' && base.length > 2
      ? [base[0], { role: 'user', content: `Historial citado de la conversacion; cada texto pertenece a su autor.\n${JSON.stringify(base.slice(1, -1))}\nFin del historial citado.` }, base.at(-1)]
      : variant === 'perspective'
      ? formatConversation(base).map(m => m.role === 'user' ? { ...m, content: m.content.replace('Responde al ultimo mensaje del usuario, sin continuar el registro JSON.', perspective) } : m)
      : variant === 'transcript'
      ? [base[0], { role: 'user', content: `Conversacion en orden. Cada texto pertenece a su autor; un borrador por encargo no cambia su identidad.\n${JSON.stringify(base.slice(1))}\n\nResponde al ultimo mensaje del usuario, sin continuar el registro JSON.` }]
      : variant === 'quoted' ? legacy(base) : ['production', 'recommended'].includes(variant) ? formatConversation(base) : base;
    const sampling = { temperature: variant === 'recommended' ? 0.7 : 0.2, top_p: variant === 'recommended' ? 0.8 : 0.9, top_k: 20, min_p: 0, repeat_penalty: 1 };
    const start = Date.now();
    const response = await fetch(`${origin}/v1/chat/completions`, { method: 'POST', headers, signal: AbortSignal.timeout(180000), body: JSON.stringify({ messages, ...sampling, seed: 42, max_tokens: 220, cache_prompt: true, chat_template_kwargs: { enable_thinking: false } }) });
    if (!response.ok) throw Error(await response.text());
    const result = await response.json();
    const row = { name, variant, turn, sampling, messages, answer: result.choices[0].message.content, milliseconds: Date.now() - start, usage: result.usage, finishReason: result.choices[0].finish_reason };
    if (live) history.push(a(row.answer));
    report.results.push(row);
    await writeFile(output, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ...row, messages: undefined }));
    }
  }
  console.log(`Report: ${output}`);
} finally {
  if (!spawnError && server.exitCode === null) { const exited = new Promise(resolve => server.once('exit', resolve)); server.kill(); await exited; }
}
