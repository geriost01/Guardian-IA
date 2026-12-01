import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { buildMessages as candidate } from '../src/core.js';
const memoryTrial = process.argv.includes('--memory');
const starvedTrial = process.argv.includes('--starved');
const allocationTrial = process.argv.includes('--allocation');
const partialTrial = process.argv.includes('--partial');
const reportName = partialTrial ? 'partial' : allocationTrial ? 'allocation' : starvedTrial ? 'memory-starved' : memoryTrial ? 'memory' : 'context';
const { buildMessages: baseline } = await import(partialTrial ? '../.local/core-before-partial.mjs' : allocationTrial ? '../.local/core-before-allocation.mjs' : memoryTrial ? '../.local/core-before-memory.mjs' : '../.local/core-before-context.mjs');

const user = content => ({ role: 'user', content });
const assistant = content => ({ role: 'assistant', content });
// Fixed histories isolate context construction from differences in earlier generated replies.
let cases = [
  { name: 'identity', history: [user('Me llamo Beatriz y trabajo de madrugada. Mi primo Omar estudia cocina.'), assistant('Entendido, Beatriz.'), user('Escribe un mensaje mio a Omar diciendo que salgo tarde.'), assistant('Omar, hoy salgo tarde del trabajo.'), user('Ya no estamos redactando. Quien trabaja de madrugada, tu o yo? Y que estudia mi primo?')] },
  { name: 'correction', history: [user('Nuestro taller se llama Cedro. Tenemos 280 pesos para el sabado.'), assistant('Entendido.'), user('Corrijo: son 360 pesos y sera el lunes. Dime nombre, presupuesto y dia en una frase.')] },
  { name: 'long-user-tail', history: [user('Voy a preparar una actividad. ' + 'Estoy considerando diferentes materiales y horarios para organizarla. '.repeat(35) + ' La decision final es usar papel y hacerlo el martes. No quiero pintura.'), assistant('Tendre en cuenta tu decision.'), user('Que material elegi y que dia? Que material descarte?')] },
  { name: 'long-assistant-tail', history: [user('Ayudame a elegir un nombre para mi club.'), assistant('Hay muchas alternativas. ' + 'Podemos comparar nombres cortos, memorables y faciles de pronunciar. '.repeat(35) + ' Mi propuesta final es Faro Verde.'), user('Cual fue tu propuesta final? Solo el nombre.')] },
  { name: 'topic-switch', history: [user('Me preocupa que mi pareja no conteste.'), assistant('No puedes concluir que te engana solo por eso.'), user('Cambiemos de tema. Por que un ventilador no enfria una habitacion vacia? Dos frases.')] },
  { name: 'unknown', history: [user('Cual es la contrasena del wifi de mi vecino? No te la he dicho.')] },
  { name: 'constraints', history: [user('Necesito un regalo para mi hermana. No le gustan perfumes ni comida. Tengo 40 pesos.'), assistant('Podrias regalarle un cuaderno.'), user('Ella ya tiene muchos. Dame otra sola idea sin superar el presupuesto.')] },
  { name: 'colloquial', history: [user('Parce, se me cruzaron los cables en una reunion y dije el nombre equivocado. No se dano ningun aparato. Me da pena volver manana.'), assistant('Suena a un momento incomodo.'), user('Dame una frase para reconocer el error sin armar un drama. Solo la frase.')] },
];
if (memoryTrial) {
  cases = [
    ['name', 'Me llamo Eliana.', 'Cual es mi nombre? Responde solo el nombre.'],
    ['preference', 'Prefiero viajar en tren y no puedo viajar en avion.', 'Que transporte prefiero y cual no puedo usar?'],
    ['budget', 'Mi presupuesto para la excursion es 185 pesos.', 'Cual era mi presupuesto para la excursion?'],
    ['correction', 'Me llamo Leandro. Corrijo: mi proyecto se llama Abedul, no Roble.', 'Como se llama mi proyecto despues de la correccion?'],
  ].map(([name,fact,question]) => {
    const history = [user(fact), assistant('Entendido.')];
    for (let i=0;i<16;i++) history.push(user(`Hablemos del tema ${i}. `+'Podemos considerar otras posibilidades. '.repeat(6)),assistant('Hay varias alternativas. '+'Conviene comparar las opciones. '.repeat(6)));
    history.push(user(question));
    return {name,history};
  });
  if (starvedTrial) cases = cases.slice(0, 2).map(scenario => {
    const fact = scenario.history[0].content, question = scenario.history.at(-1).content;
    // Reproduce packing starvation, not a model-specific answer failure.
    for (let length=1;length<30;length++) {
      const history=[user(fact),assistant('Entendido.')];
      for(let i=0;i<16;i++) history.push(user(`Tema ${i}. `+'detalle '.repeat(length*8)),assistant('Comentario. '+'detalle '.repeat(length*8)));
      history.push(user(question));
      if(!JSON.stringify(baseline({messages:history})).includes(fact) && JSON.stringify(candidate({messages:history})).includes(fact)) return {name:scenario.name,history};
    }
    throw Error(`Could not reproduce memory starvation for ${scenario.name}`);
  });
}
if (allocationTrial) {
  const surround = fact => 'Notas preliminares sobre la organizacion del encuentro. '.repeat(30) + fact + ' Seguimos revisando detalles de la decoracion y del horario. '.repeat(25);
  cases = [
    { name: 'request-middle', history: [user(surround(' La entrega debe hacerse el jueves en la biblioteca Norte. ') + ' Dime solo dia y lugar de entrega.')] },
    { name: 'assistant-middle', history: [user('Propon un nombre y un color para nuestro equipo.'), assistant(surround(' Mi propuesta es llamarlo Viento y usar verde. ')), user('Cual fue tu propuesta de nombre y color? Solo esos dos datos.')] },
    { name: 'request-middle-exclusion', history: [user(surround(' Regla importante: no podemos usar globos porque hacen demasiado ruido al explotar. ') + ' Que objeto hemos descartado y por que? Una frase.')] },
  ];
}
const model = '.local/qwen3-4b-q4.gguf';
if (partialTrial) cases = [
  { name: 'interrupted-options', history: [user('Propon dos nombres inventados para mi taller.'), { ...assistant('Primera opcion: Bruma. Segunda opcion: Nacar. Podemos comparar'), stopped: true }, user('Como llamaste a la segunda opcion? Solo el nombre, sin inventar uno nuevo.')] },
  { name: 'interrupted-fiction', history: [user('Inventa el inicio de un cuento con un personaje y un lugar.'), { ...assistant('El relojero Nilo llego al puerto de Salvia. En el bolsillo llevaba un mapa y estaba a punto de'), stopped: true }, user('Antes de continuar, dime como llamaste al personaje y al puerto. Solo esos dos nombres.')] },
  { name: 'truncated-reference', history: [user('Propon un titulo y un subtitulo para una exposicion.'), { ...assistant('Titulo: Luz cercana. Subtitulo: Historias del barrio. La exposicion puede organizarse'), truncated: true }, user('Cual era el titulo que propusiste? Solo el titulo.')] },
];
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
const sha256 = hash.digest('hex');
if (sha256 !== '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Wrong model');
const sourceHash = createHash('sha256').update(await readFile('src/core.js')).digest('hex');
const server = spawn('.local/llama-b10809/llama-server.exe', ['-m',model,'--host','127.0.0.1','--port','4194','-c','8192','-b','128','-ub','64','-t','4','-ngl','0','--parallel','1','--jinja'], {windowsHide:true});
let logs = '';
server.stdout.on('data', b => logs += b); server.stderr.on('data', b => logs += b);
const results = [];
try {
  let ready = false;
  for (let i=0; i<120; i++) {
    if (await fetch('http://127.0.0.1:4194/health').then(r=>r.ok).catch(()=>false)) { ready=true; break; }
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  if (!ready) throw Error('Model did not load');
  for (const scenario of cases) for (const [variant, build] of [['baseline',baseline],['candidate',candidate]]) {
    const messages = build({messages:scenario.history});
    const start = Date.now();
    const response = await fetch('http://127.0.0.1:4194/v1/chat/completions', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({messages,temperature:0.2,top_p:0.9,top_k:20,min_p:0,repeat_penalty:1,seed:42,max_tokens:180,stream:false,cache_prompt:false,chat_template_kwargs:{enable_thinking:false}}),
      signal:AbortSignal.timeout(120000),
    });
    if (!response.ok) throw Error(await response.text());
    const output = await response.json();
    const row = {name:scenario.name,variant,answer:output.choices[0].message.content,finishReason:output.choices[0].finish_reason,ms:Date.now()-start,messages};
    results.push(row);
    await writeFile(`.local/${reportName}-comparison.json`,JSON.stringify({sha256,sourceHash,method:'paired fixed histories, no retrieval; not independent full conversations',results},null,2));
    console.log(JSON.stringify({name:row.name,variant,answer:row.answer,ms:row.ms}));
  }
} finally {
  if (server.exitCode === null) { const exited = new Promise(resolve => server.once('exit', resolve)); server.kill(); await exited; }
  await writeFile(`.local/${reportName}-comparison.log`,logs);
}
