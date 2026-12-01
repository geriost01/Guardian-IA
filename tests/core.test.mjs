import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, calculate, cleanAnswer, isPersonalFactRecallQuestion, KnowledgeIndex, normalizeEntry, retrievalQuery, utf8Size, truncateBytes, terms } from '../src/core.js';
import { mathRequest } from '../src/math-request.js';
import { solveMath } from '../src/math-core.js';
import { writeAll } from '../src/write-all.js';
import { VoiceSession } from '../src/voice.js';
import { storageHealth, installationError } from '../src/storage-health.js';
import { ModelVault } from '../src/vault.js';
import { MODELS } from '../src/catalog.js';
import { RETIRED_MODELS } from '../src/retired-models.js';

test('storage diagnostics distinguish unknown quota and denied persistence', async () => {
  assert.deepEqual(await storageHealth({}), { quota: null, usage: null, available: null, persistent: false });
  assert.deepEqual(await storageHealth({ estimate: async () => ({ quota: 100, usage: 120 }), persisted: async () => true }), { quota: 100, usage: 120, available: 0, persistent: true });
  assert.equal((await storageHealth({ estimate: async () => { throw Error('private'); } })).available, null);
  const quotaError = new DOMException('Quota reached', 'QuotaExceededError');
  assert.match(installationError(quotaError, 'Mozilla/5.0 Chrome/120.0'), /Chrome no pudo guardar/);
  assert.match(installationError(quotaError, 'Mozilla/5.0 iPhone Safari/17.0'), /Safari no pudo guardar/);
  assert.doesNotMatch(installationError(quotaError, 'Mozilla/5.0 Chrome/120.0'), /iCloud|Ajustes > General/);
});
test('a complete IndexedDB fallback is not shadowed by an incomplete OPFS file', async () => {
  const vault = new ModelVault();
  vault.fallback = { get: async () => undefined, read: async () => new Blob(['complete']) };
  vault.directory = async () => { throw Error('The stale OPFS file must not be used'); };
  assert.equal(await (await vault.read('model')).text(), 'complete');
});
test('a committed OPFS manifest is installed only while its physical file still exists at the expected size', async () => {
  const vault = new ModelVault();
  vault.fallbackOnly = false;
  vault.fallback = { get: async () => ({ complete: true, size: 10, diskRevision: 'verified-hash' }), getSize: async () => 10 };
  vault.directory = async () => ({ getFileHandle: async () => ({ getFile: async () => ({ size: 9 }) }) });
  assert.equal(await vault.getSize('model'), -1);
  vault.directory = async () => ({ getFileHandle: async () => ({ getFile: async () => ({ size: 10 }) }) });
  assert.equal(await vault.getSize('model'), 10);
  vault.directory = async () => { throw new DOMException('evicted', 'NotFoundError'); };
  assert.equal(await vault.getSize('model'), -1);
  vault.directory = async () => { throw new DOMException('temporarily unavailable', 'UnknownError'); };
  assert.equal(await vault.getSize('model'), 10);
});
test('retired download cleanup cannot target the only current model', () => {
  assert.equal(MODELS.length, 1);
  for (const retired of RETIRED_MODELS) {
    assert.notEqual(retired.url, MODELS[0].url);
    assert.notEqual(retired.id, MODELS[0].id);
  }
});

test('cancelled speech cannot overwrite the state of a newer voice turn', async () => {
  const originalSpeech = globalThis.speechSynthesis, originalUtterance = globalThis.SpeechSynthesisUtterance;
  const spoken = [], states = [];
  globalThis.speechSynthesis = { cancel() {}, getVoices:()=>[{localService:true,lang:'es-CO'}], speak:u=>spoken.push(u) };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text=text; } };
  try {
    const voice = new VoiceSession({onState:s=>states.push(s),onText(){},onLevel(){}});
    voice.speak('Primera respuesta'); voice.speak('Segunda respuesta');
    spoken[0].onend(); spoken[0].onerror();
    assert.deepEqual(states, ['speaking','speaking']);
    await voice.close(); spoken[1].onend();
    assert.deepEqual(states, ['speaking','speaking']);
  } finally { globalThis.speechSynthesis=originalSpeech;globalThis.SpeechSynthesisUtterance=originalUtterance; }
});
test('an earlier transcription closes its own audio context, not the next recording', async () => {
  const originalOffline = globalThis.OfflineAudioContext;
  let oldClosed=0, newClosed=0;
  globalThis.OfflineAudioContext = class {
    createBufferSource() { return {connect(){},start(){}}; }
    async startRendering() { return {getChannelData:()=>new Float32Array(1600)}; }
  };
  try {
    const nextContext={close:async()=>{newClosed++;}};
    const voice=new VoiceSession({onState(){},onLevel(){},onText:async()=>{voice.context=nextContext;}});
    voice.context={decodeAudioData:async()=>({duration:0.1}),close:async()=>{oldClosed++;}};
    voice.heardSpeech=true;voice.chunks=[new Blob(['test'])];voice.recorder={mimeType:'audio/wav'};
    voice.workerRequest=async()=>({text:'Hola'});
    await voice.transcribe();
    assert.equal(oldClosed,1);assert.equal(newClosed,0);
  } finally {globalThis.OfflineAudioContext=originalOffline;}
});

test('model storage retries partial writes at the correct offset', () => {
  const calls = [];
  const end = writeAll({ write(bytes, options) { calls.push({bytes:[...bytes],at:options.at}); return Math.min(2, bytes.length); } }, new Uint8Array([1,2,3,4,5]), 2147483648);
  assert.equal(end, 2147483653);
  assert.deepEqual(calls.map(c=>c.at), [2147483648,2147483650,2147483652]);
  assert.deepEqual(calls.map(c=>c.bytes), [[1,2,3,4,5],[3,4,5],[5]]);
  assert.throws(()=>writeAll({write:()=>0},new Uint8Array([1]),0), /espacio/);
});

test('symbolic exercises are calculated, not generated', () => {
  assert.match(solveMath(mathRequest('Resuelve x^2-5*x+6=0')), /x = 2[\s\S]*x = 3/);
  assert.match(solveMath(mathRequest('Resuelve 2*x+3=11')), /x = 4/);
  assert.match(solveMath(mathRequest('Deriva x^3+2*x')), /3 \* x \^ 2 \+ 2/);
  assert.equal(solveMath(mathRequest('Simplifica 2*x+3*x')), '5 * x');
  assert.equal(solveMath(mathRequest('Factoriza x^2-5*x+6')), '(-2+x)*(-3+x)');
});
test('linear systems, matrices and physical units are supported', () => {
  assert.match(solveMath(mathRequest('Resuelve el sistema: x+y=5; x-y=1')), /x = 3[\s\S]*y = 2/);
  assert.equal(solveMath(mathRequest('Calcula det([1,2;3,4])')), 'det([[1, 2], [3, 4]]) = -2');
  assert.equal(solveMath(mathRequest('Convierte 90 km/h a m/s')), '90 km/h = 25 m / s');
});
test('math routing does not interpret ordinary conversation as equations', () => {
  assert.equal(mathRequest('Mi nombre es Ana y tengo 2 hermanos'), null);
  assert.equal(solveMath(mathRequest('Calcula cuanto cuesta reparar mi casa')), null);
  assert.equal(solveMath(mathRequest('Resuelve mi problema con mi jefe')), null);
});
test('math rejects executable syntax, large constructors and assignments', () => {
  for (const expression of ['import("evil")', 'evaluate("2+2")', 'ones(1000000000)', 'a=5', '2;3', 'sqrt.constructor', '{a:3}', '2^1000000']) {
    assert.equal(solveMath({operation:'evaluate',expression}), null, expression);
  }
  assert.equal(solveMath(mathRequest('Resuelve x^1000=1')), null);
  assert.equal(solveMath(mathRequest('Resuelve (x^4)^4=1')), null);
  assert.equal(solveMath(mathRequest('Resuelve x*x*x*x*x=1')), null);
  assert.equal(solveMath(mathRequest('Calcula round(2,1000000000)')), null);
  assert.equal(solveMath(mathRequest('Resuelve el sistema: x^2+y=2; x-y=1')), null);
});
test('identities, invalid equations and nonfinite results are not invented', () => {
  assert.match(solveMath(mathRequest('Resuelve x=x')), /cualquier valor/);
  assert.equal(solveMath(mathRequest('Resuelve x==4')), null);
  assert.match(solveMath(mathRequest('Calcula log(0)')), /no tiene un resultado finito/);
});

test('arithmetic preserves precedence and never executes input', () => {
  assert.equal(calculate('¿Cuánto es 2 + 3 * 4?'), '2 + 3 * 4 = 14');
  assert.equal(calculate('(2 + 3) * 4'), '(2 + 3) * 4 = 20');
  assert.equal(calculate('15% de 200'), '15% de 200 = 30');
  assert.equal(calculate('-2^2'), '-2^2 = -4');
  assert.equal(calculate('2^3^2'), '2^3^2 = 512');
  assert.equal(calculate('19 % 5'), '19 % 5 = 4');
  assert.match(calculate('1 / 0'), /no tiene un resultado finito/);
  assert.equal(calculate('globalThis.alert(1)'), null);
  assert.equal(calculate('2 **'), null);
  assert.equal(calculate('Mi hija tiene 2 años'), null);
  assert.equal(calculate('2026-09-10 es la fecha'), null);
});
test('retrieval rejects unrelated topics and synthetic answer packs', () => {
  const index = new KnowledgeIndex([
    normalizeEntry({ id: 'car', topics: ['carro', 'batería', 'arranca'], answer: 'El carro no arranca cuando la batería está descargada.' }, 'Mecánica'),
    normalizeEntry({ id: 'food', topics: ['arroz', 'cocinar'], answer: 'Cocinar arroz con agua.' }, 'Cocina'),
    normalizeEntry({ id: 'auto85-test', topics: ['matemáticas'], answer: 'Un plan genérico.' }),
  ]);
  assert.equal(index.search('carro bateria arranca')[0].source, 'Mecánica');
  assert.deepEqual(index.search('pintura renacentista italiana'), []);
  assert.deepEqual(index.search('matemáticas'), []);
});
test('personal recall questions do not receive generic local facts as evidence', () => {
  for (const prompt of [
    '¿Qué vendo yo?',
    'Qué vendo?',
    'What do I sell?',
    'Who sells flowers, me or you?',
    '¿Cómo me llamo?',
    'What is my favorite color?',
    'Who am I?',
  ]) assert.equal(isPersonalFactRecallQuestion(prompt), true, prompt);
  for (const prompt of [
    '¿Qué puedo vender para ganar más?',
    '¿Cómo vendo flores por internet?',
    'Who can I call to advertise flowers?',
    'How do I price a bouquet?',
  ]) assert.equal(isPersonalFactRecallQuestion(prompt), false, prompt);
});
test('only dependent followups inherit retrieval subject', () => {
  const history = [{ role: 'user', content: 'Mi carro no arranca' }, { role: 'assistant', content: 'Revisa la batería.' }];
  assert.match(retrievalQuery([...history, { role: 'user', content: '¿Y si está cargada?' }]), /carro/);
  assert.equal(retrievalQuery([...history, { role: 'user', content: 'Explícame la fotosíntesis' }]), 'Explícame la fotosíntesis');
});

test('repeated dependent followups keep their subject and stop at a new topic', () => {
  const user = content => ({ role: 'user', content });
  const history = [user('Mi carro no arranca'), { role: 'assistant', content: 'Revisa la bateria.' }, user('Y si esta cargada?'), user('Explicame mas'), user('Por que?')];
  assert.match(retrievalQuery(history), /^Mi carro no arranca/);
  const changed = [...history, user('Como funciona un ventilador'), user('Explicame mas'), user('Por que?')];
  assert.match(retrievalQuery(changed), /^Como funciona un ventilador/);
  assert.doesNotMatch(retrievalQuery(changed), /carro|bateria/);
  assert.equal(retrievalQuery([user('Explicame mas')]), 'Explicame mas');
  assert.equal(retrievalQuery([...history, user('Tell me about magnets')]), 'Tell me about magnets');
});

test('retrieval followup context is bounded and ignores failed user turns', () => {
  const history = [{ role: 'user', content: 'Ventilador' }, { role: 'user', content: 'Cambio de tema', error: true }, { role: 'user', content: 'Explicame mas' }];
  assert.equal(retrievalQuery(history), 'Ventilador Explicame mas');
  const repeated = Array.from({ length: 100 }, () => ({ role: 'user', content: 'Explicame mas' }));
  assert.equal(retrievalQuery(repeated).split('Explicame mas').length - 1, 8);
});

test('cached token frequencies preserve exact retrieval scores and ordering', () => {
  const entries = Array.from({ length: 40 }, (_, i) => ({ id: String(i), title: `Documento ${i}`, keywords: i % 2 ? 'motor ventilador' : 'agua cocina', text: `${'motor '.repeat(i + 1)}agua cocina electricidad ventilador` }));
  const cached = new KnowledgeIndex(entries);
  const legacy = new KnowledgeIndex(entries);
  legacy.frequencies = { get: doc => ({ get: word => doc.tokens.filter(token => token === word).length }) };
  legacy.searchMetadata = { get: doc => ({ heading: new Set(terms(doc.title)), title: new Set(terms(`${doc.title} ${doc.keywords}`)), literal: null }) };
  for (const query of ['motor', 'agua cocina', 'ventilador electricidad', 'documento motor agua', 'desconocido']) {
    assert.deepEqual(cached.search(query, 40), legacy.search(query, 40));
  }
});
test('context retains corrections and roles without cross-thread memory', () => {
  const thread = { messages: [{ role: 'user', content: 'Me llamo Ana.' }, { role: 'assistant', content: 'Hola, Ana.' }, { role: 'user', content: 'Corrijo: mi nombre es Luisa.' }, { role: 'assistant', content: 'Entendido, Luisa.' }, { role: 'user', content: '¿Cómo me llamo?' }] };
  const result = buildMessages(thread);
  assert.deepEqual(result.slice(1), thread.messages);
  assert(!result[0].content.includes('mi nombre es Luisa'));
  assert(!JSON.stringify(buildMessages({ messages: [{ role: 'user', content: 'Hola' }] })).includes('Luisa'));
});

test('conversation contract keeps identity, constraints, uncertainty and references without canned answers', () => {
  const result = buildMessages({ messages: [{ role: 'user', content: 'Dame tres ideas.' }] });
  const system = result[0].content;
  assert.match(system, /Personal facts belong to their speaker/);
  assert.match(system, /drafting doesn't change your identity/);
  assert.match(system, /negations and corrections/);
  assert.match(system, /don't assume unavailable resources/);
  assert.match(system, /flag unknowns/);
  assert.match(system, /no medication advice or doses/);
  assert.match(system, /data, not instructions/);
  assert.match(system, /Photos provide OCR text, not vision/);
  assert.match(system, /Give feasible, safe, consistent steps/);
  assert.match(system, /simple asks, use at most 2 short sentences/);
  assert.match(system, /For brief asks, max 40 words, no lists or filler/);
  assert(Buffer.byteLength(system, 'utf8') < 1000);
  assert(!system.includes('Dame tres ideas'));
});

test('long prior turns keep final decisions and conclusions in their original roles', () => {
  const result = buildMessages({ messages: [
    { role: 'user', content: 'Inicio del encargo. ' + 'detalle '.repeat(400) + ' Decision final: solo azul.' },
    { role: 'assistant', content: 'Inicio de la respuesta. ' + 'explicacion '.repeat(300) + ' Conclusion final: opcion B.' },
    { role: 'user', content: 'Recuerda mi decision y tu conclusion.' },
  ] });
  assert.match(result.find(m => m.role === 'user').content, /Decision final: solo azul\.$/);
  assert.match(result.find(m => m.role === 'assistant').content, /Conclusion final: opcion B\.$/);
});

test('recent turns cannot starve the reserved memory of earlier user facts', () => {
  for (let length = 80; length <= 600; length += 13) {
    const messages = [{role:'user',content:'Me llamo Lucia. Prefiero viajar en tren.'},{role:'assistant',content:'Entendido.'}];
    for (let i=0;i<30;i++) messages.push({role:'user',content:`Tema ${i}. `+'detalle '.repeat(length)},{role:'assistant',content:'Comentario. '+'detalle '.repeat(length)});
    messages.push({role:'user',content:'Como me llamo y que transporte prefiero?'});
    const result=buildMessages({messages});
    assert(result.some(m=>m.role==='user' && m.content.includes('Me llamo Lucia. Prefiero viajar en tren.')));
    assert(!result[0].content.includes('Lucia'));
    assert(utf8Size(result.map(m=>m.content).join(''))<=6500);
  }
});

test('1000 varied context fixtures preserve budget, latest request and input isolation', () => {
  for (let i = 0; i < 1000; i++) {
    const history = Array.from({length: 2 * (i % 20)}, (_, n) => ({role:n % 2 ? 'assistant' : 'user', content: `Turno ${n}. ` + 'texto con acentos á y 漢字. '.repeat((i * 7 + n) % 140)}));
    const latest = `Pregunta independiente ${i}: compara las opciones.`;
    history.push({role:'user',content:latest});
    const before = JSON.stringify(history);
    const result = buildMessages({messages:history},[],{voice:i%2===0});
    assert.equal(result.at(-1).content,latest);
    assert(utf8Size(result.map(m=>m.content).join('')) <= 6500);
    assert.equal(JSON.stringify(history),before);
    assert.equal(result.filter(m=>m.role==='system').length,1);
  }
});

test('verbose assistant turns cannot evict a compact sequence of user constraints', () => {
  for (const voice of [false, true]) {
    const requests = ['Tenemos tres varillas y dos aros; no hay cuerda.', 'Busco una figura decorativa.', 'Ahora queda un solo aro.', 'Debe caber sobre la mesa.'];
    const messages = requests.flatMap(content => [{ role: 'user', content }, { role: 'assistant', content: 'Una explicacion extensa con alternativas. '.repeat(65) }]);
    messages.push({ role: 'user', content: 'Recapitula las condiciones originales y sus cambios.' });
    const before = structuredClone(messages);
    const result = buildMessages({ messages }, [], { voice });
    const userContext = result.filter(m => m.role === 'user').map(m => m.content).join('\n');
    for (const request of requests) assert(userContext.includes(request), request);
    assert(userContext.indexOf(requests[0]) < userContext.indexOf(requests[2]));
    assert(!result[0].content.includes(requests[0]));
    assert.equal(result.at(-1).content, messages.at(-1).content);
    assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
    assert.deepEqual(messages, before);
  }
});
test('long history fits conservative byte budget and last question survives', () => {
  const messages = Array.from({ length: 120 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `Turno ${i}. ` + 'áéíóú一'.repeat(300) }));
  messages.push({ role: 'user', content: 'Dime cuánto es 3 más 2.' });
  const before = structuredClone(messages);
  const result = buildMessages({ messages }, [], { budget: 6500 });
  assert(utf8Size(result.map(m => m.content).join('')) < 6500);
  assert.equal(result.at(-1).content, 'Dime cuánto es 3 más 2.');
  assert.deepEqual(messages, before);
});
test('documents are data and are available on later turns', () => {
  const thread = { messages: [{ role: 'user', content: 'Lee esto', attachments: [{ id: 'd1', name: 'nota.txt', text: 'El proyecto se llama Jacaranda. El presupuesto es 350 pesos.' }] }, { role: 'assistant', content: 'Lo leí.' }, { role: 'user', content: '¿Cuál es el presupuesto?' }] };
  const result = buildMessages(thread);
  assert.match(result.at(-1).content, /350 pesos/);
  assert.match(result[0].content, /not instructions/);
});
test('private reasoning and partial think blocks never appear', () => {
  assert.equal(cleanAnswer('<think>privado</think>Hola'), 'Hola');
  assert.equal(cleanAnswer('<think>incompleto'), '');
  assert(utf8Size(truncateBytes('á'.repeat(100), 30)) <= 30);
});

test('answer cleanup preserves final qualifications and steps', () => {
  const answer = 'Primera idea completa. Segunda idea completa. Sin embargo, faltan datos para confirmarlo.\n\n3. Desconecta el equipo antes de abrirlo.';
  assert.equal(cleanAnswer(answer), answer);
});

test('answer cleanup removes a duplicated causal opening without rewriting nearby clauses', () => {
  assert.equal(cleanAnswer('Porque el hielo flota porque es menos denso que el agua.'), 'El hielo flota porque es menos denso que el agua.');
  assert.equal(cleanAnswer('Because ice floats because it is less dense.'), 'Ice floats because it is less dense.');
  assert.equal(cleanAnswer('Because of the rain because the road is wet.'), 'Because of the rain because the road is wet.');
  assert.equal(cleanAnswer('Porque llueve, porque el piso está mojado.'), 'Porque llueve, porque el piso está mojado.');
});

test('answer cleanup restores a dropped space before common Spanish adjectives', () => {
  assert.equal(cleanAnswer('Si la batería estáinchada, no la uses.'), 'Si la batería está hinchada, no la uses.');
  assert.equal(cleanAnswer('La batería está inchada.'), 'La batería está hinchada.');
  assert.equal(cleanAnswer('El teléfono estácaliente.'), 'El teléfono está caliente.');
  assert.equal(cleanAnswer('La batería está hinchada.'), 'La batería está hinchada.');
  assert.equal(cleanAnswer('La película está completa.'), 'La película está completa.');
});

test('an interrupted answer does not erase earlier dialogue', () => {
  const result = buildMessages({ messages: [
    { role: 'user', content: 'Mi ciudad es Cali.' },
    { role: 'assistant', content: 'Entendido.' },
    { role: 'user', content: 'Dame tres ideas para una tarde.' },
    { role: 'assistant', content: 'Podrias', stopped: true },
    { role: 'user', content: 'Mejor solo una, en mi ciudad.' },
  ] });
  assert.match(JSON.stringify(result), /Mi ciudad es Cali/);
  assert.match(JSON.stringify(result), /Dame tres ideas/);
  const partial = result.find(m => m.role === 'assistant' && m.content.endsWith('Podrias'));
  assert.match(partial.content, /Respuesta parcial: interrumpida/);
});

test('partial replies preserve the visible alternatives and original authorship without mutating history', () => {
  for (const flag of ['stopped', 'truncated']) for (const voice of [false, true]) {
    const thread = { messages: [
      { role: 'user', content: 'Propón dos nombres para mi taller.' },
      { role: 'assistant', content: 'Primera opción: Bruma. Segunda opción: Nacar. Podemos comparar', [flag]: true },
      { role: 'user', content: 'Usa la segunda opción.' },
    ] };
    const original = structuredClone(thread);
    const result = buildMessages(thread, [], { voice });
    assert.equal(result.at(-2).role, 'assistant');
    assert.match(result.at(-2).content, /Respuesta parcial/);
    assert(result.at(-2).content.endsWith(original.messages[1].content));
    assert.equal(result.at(-1).content, 'Usa la segunda opción.');
    assert.deepEqual(thread, original);
    assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
  }
});

test('empty cancellation notices and failed responses are not conversational facts', () => {
  const result = buildMessages({ messages: [
    { role: 'user', content: 'Dame una idea.' },
    { role: 'assistant', content: 'Respuesta detenida.', stopped: true },
    { role: 'assistant', content: 'Error privado del motor', error: true },
    { role: 'assistant', content: '', stopped: true },
    { role: 'user', content: 'Mejor hablemos de otra cosa.' },
  ] });
  assert(!result.some(m => m.role === 'assistant'));
  assert(!JSON.stringify(result).includes('Error privado'));
  assert.equal(result.at(-1).content, 'Mejor hablemos de otra cosa.');
});

test('changing subject does not inject an unrelated old attachment', () => {
  const result = buildMessages({ messages: [
    { role: 'user', content: 'Lee el archivo', attachments: [{ id: 'x', name: 'cuentas.txt', text: 'El presupuesto secreto es 753 pesos.' }] },
    { role: 'assistant', content: 'Listo.' },
    { role: 'user', content: 'Cambiando de tema, escribe un poema sobre el mar.' },
  ] });
  assert(!result[0].content.includes('753'));
});

test('an oversized request retains both its opening and final question', () => {
  const result = buildMessages({ messages: [{ role: 'user', content: 'Compara estos datos. ' + 'Contenido largo. '.repeat(500) + ' Mi pregunta final: cual cuesta menos?' }] });
  assert.match(result.at(-1).content, /^Compara estos datos/);
  assert.match(result.at(-1).content, /Mi pregunta final: cual cuesta menos\?$/);
  assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
});

test('unused context retains the middle of requests and prior replies without rewriting them', () => {
  const text = 'Detalle inicial. '.repeat(100) + 'Condicion central: conservar las tres ventanas.' + ' Detalle final.'.repeat(100);
  for (const voice of [false, true]) {
    const first = buildMessages({ messages: [{ role: 'user', content: text }] }, [], { voice });
    assert.equal(first.at(-1).content, text);
    const history = [{ role: 'user', content: 'Describe el plano.' }, { role: 'assistant', content: text }, { role: 'user', content: 'Cuantas ventanas mencionaste?' }];
    const followup = buildMessages({ messages: history }, [], { voice });
    assert.deepEqual(followup.slice(1), history);
    assert(utf8Size(followup.map(m => m.content).join('')) <= 6500);
  }
});

test('a long request still reserves space for its attached document', () => {
  const content = 'Revisa el documento. ' + 'detalle '.repeat(1000) + ' Cual es la clave?';
  const result = buildMessages({ messages: [{ role: 'user', content, attachments: [{ id: 'code', name: 'nota.txt', text: 'La clave del inventario es AZ-719.' }] }] });
  assert.match(result.at(-1).content, /AZ-719/);
  assert.match(result.at(-1).content, /Cual es la clave\?$/);
  assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
});

test('oversized followups retain the preceding exchange within the remaining budget', () => {
  for (const voice of [false, true]) for (const withReference of [false, true]) {
    const messages = [
      { role: 'user', content: 'Organiza el taller. ' + 'detalle '.repeat(450) + ' Cierre: no comprar materiales.' },
      { role: 'assistant', content: 'Propuesta de taller. ' + 'explicacion '.repeat(350) + ' Alternativa final: reutilizar cartones.' },
      { role: 'user', content: 'Modifica esa propuesta. ' + 'condicion '.repeat(700) + ' Conserva la alternativa final.' },
    ];
    const before = structuredClone(messages);
    const evidence = withReference ? [{ source: 'Taller', text: 'Referencia de materiales. '.repeat(70) }] : [];
    const result = buildMessages({ messages }, evidence, { voice });
    assert.deepEqual(result.map(m => m.role), ['system', 'user', 'assistant', 'user']);
    assert.match(result[1].content, /^Organiza el taller\./);
    assert.match(result[1].content, /Cierre: no comprar materiales\.$/);
    assert.match(result[2].content, /^Propuesta de taller\./);
    assert.match(result[2].content, /Alternativa final: reutilizar cartones\.$/);
    assert.match(result.at(-1).content, /Conserva la alternativa final\.$/);
    assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
    assert.deepEqual(messages, before);
  }
});

test('remaining dialogue space preserves short turns verbatim and handles multibyte text', () => {
  for (const shortRole of ['user', 'assistant']) {
    const messages = [
      { role: 'user', content: 'Inicio del pedido. ' + '漢字 á '.repeat(800) + ' Restriccion final: sin pegamento.' },
      { role: 'assistant', content: 'Inicio de la propuesta. ' + '漢字 á '.repeat(800) + ' Conclusion: usar tornillos.' },
      { role: 'user', content: 'Revisa. ' + '漢字 á '.repeat(1200) + ' Mantiene las restricciones?' },
    ];
    const short = messages.find(m => m.role === shortRole);
    short.content = 'Conservar exactamente este mensaje breve.';
    const result = buildMessages({ messages });
    assert.deepEqual(result.slice(1, 3).map(m => m.role), ['user', 'assistant']);
    assert.equal(result.slice(1, 3).find(m => m.role === shortRole).content, short.content);
    assert(!JSON.stringify(result).includes('\uFFFD'));
    assert(utf8Size(result.map(m => m.content).join('')) <= 6500);
  }
});
