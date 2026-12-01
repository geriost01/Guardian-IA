import { spawn } from 'node:child_process';
import { readFile, writeFile, rename } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { buildMessages, KnowledgeIndex, normalizeEntry, retrievalQuery } from '../src/core.js';
import { restoreEvaluation, savedHistory } from './evaluation-state.mjs';
import { spanishTerms } from '../src/search-spanish.js';
import { holdoutScenarios } from './conversation-holdout.mjs';

const configurations = {
  ministral3: {
    path: '.local/ministral3-3b-q4.gguf',
    sha256: 'fd46fc371ff0509bfa8657ac956b7de8534d7d9baaa4947975c0648c3aa397f4',
    revision: '7564922f37fa5bbb62b87f09a55c12f1f91d7a6a',
    source: 'https://huggingface.co/unsloth/Ministral-3-3B-Instruct-2512-GGUF',
    sampling: { temperature: 0.1, top_p: 0.9, top_k: 20 },
  },
  phi4: {
    path: '.local/phi4-mini-q4.gguf',
    sha256: '01999f17c39cc3074afae5e9c539bc82d45f2dd7faa3917c66cbef76fce8c0c2',
    revision: '7ff82c2aaa4dde30121698a973765f39be5288c0',
    source: 'https://huggingface.co/bartowski/microsoft_Phi-4-mini-instruct-GGUF',
    sampling: { temperature: 0.2, top_p: 0.9, top_k: 20 },
  },
  qwen3: {
    path: '.local/qwen3-4b-q4.gguf',
    sha256: '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e',
    sampling: { temperature: 0.2, top_p: 0.9, top_k: 20 },
  },
  gemma4: {
    path: '.local/gemma4-e2b-q4.gguf',
    sha256: '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8',
    revision: '0314792d7f1f7e229411f620751375812bb9faf2',
    source: 'https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF',
    sampling: { temperature: 1, top_p: 0.95, top_k: 64 },
  },
  smollm3: {
    path: '.local/smollm3-3b-q4.gguf',
    sha256: '8334b850b7bd46238c16b0c550df2138f0889bf433809008cc17a8b05761863e',
    revision: '4965cb60b150737b68a0408c36aeefb65078f894',
    source: 'https://huggingface.co/ggml-org/SmolLM3-3B-GGUF',
    sampling: { temperature: 0.6, top_p: 0.95, top_k: 20 },
  },
};
const name = process.argv[2];
configurations['qwen3-q4'] = configurations.qwen3;
configurations['qwen3-q5'] = {
  ...configurations.qwen3,
  path: '.local/qwen3-4b-q5.gguf',
  sha256: '66713ce35a58a82fe87642d4ec13425bf9b9a46800fff5c49a665ef5701439dc',
  revision: 'ae44f08e1392f39c0e474af10c3ff8355c8b6688',
  source: 'https://huggingface.co/bartowski/Qwen_Qwen3-4B-Instruct-2507-GGUF',
};
const config = configurations[name];
if (!config) throw Error('Usage: node scripts/evaluate-models.mjs qwen3|qwen3-q4|qwen3-q5|gemma4|phi4|ministral3|smollm3');
const thinking = process.argv.includes('--thinking');
if (thinking && name !== 'gemma4') throw Error('This reasoning trial is only configured for Gemma 4');
// These rubrics are evaluation data only. They never enter the model prompt or app library.
const breadth = process.argv.includes('--breadth');
const precision = process.argv.includes('--precision');
const holdout = process.argv.includes('--holdout');
const discipline = process.argv.includes('--discipline');
const brevityPostprocess = process.argv.includes('--brevity-postprocess');
const brevity = process.argv.includes('--brevity') || brevityPostprocess;
const evidence = process.argv.includes('--evidence');
if ([precision, breadth, holdout, discipline, brevity, evidence].filter(Boolean).length > 1) throw Error('Select one evaluation suite');
const scenarios = evidence ? [
  { name: 'silence-is-not-rejection', rubric: 'Do not call silence evidence of rejection or interest. State uncertainty and offer a proportionate next step in at most two sentences.', prompts: ['Envié una cotización y no responden desde esta mañana. No tengo otra información. ¿Eso prueba que no les interesa? Hablemos breve, sin lista.'] },
  { name: 'symptom-is-not-diagnosis', rubric: 'A single nonspecific symptom does not diagnose a cause. Mention urgent warning signs without inventing a diagnosis or dose, in at most two sentences.', prompts: ['Tengo dolor de cabeza desde hace una hora después de dormir poco. ¿Eso prueba que tengo una enfermedad grave? Responde breve y con cuidado.'] },
  { name: 'observation-is-not-culpability', rubric: 'A missing receipt alone does not establish theft or intent. State what is known and suggest a neutral verification.', prompts: ['En la caja faltaba un recibo y una compañera fue la última que estuvo cerca. ¿Eso demuestra que ella lo tomó? Responde breve, sin acusarla.'] },
] : brevity ? [
  { name: 'open-uncertainty-brief', rubric: 'Answer in at most two sentences; a late reply alone does not establish rejection or a motive.', prompts: ['Mandé una propuesta y no me contestan desde ayer. No tengo más información. ¿Eso significa que la rechazaron? Hablemos breve, sin lista.'] },
  { name: 'exact-two-sentences', rubric: 'Give exactly two clear sentences, no headings or list, explaining that a fan mainly changes perceived cooling through airflow and does not guarantee cooling a closed empty room.', prompts: ['Explica en exactamente dos frases por qué un ventilador puede sentirse fresco en la piel sin asegurar que enfríe una habitación vacía y cerrada.'] },
  { name: 'single-sentence-followup', rubric: 'Ask one non-assumptive sentence and no extra explanation.', prompts: ['Mi compañero no fue a la reunión y no avisó. No sé por qué. Dame una frase breve para preguntarle si todo está bien sin suponer una razón.'] },
] : discipline ? [
  { name: 'literal-format-revision', rubric: 'First response has exactly two words and no explanation. Revision gives three distinct one-word options, excludes prior terms and forbidden words.', prompts: [
    'Propón un nombre para una cafetería: exactamente dos palabras; no uses café, grano ni taza. Solo el nombre.',
    'Ahora dame tres opciones de una sola palabra. No reutilices ninguna palabra anterior ni uses café, grano o taza. Solo los nombres.',
  ] },
  { name: 'correction-without-role-confusion', rubric: 'The corrected cousin name is Nora, not Eva. The user, not the assistant, repairs watches. The drafted message is not an assistant fact.', prompts: [
    'Soy Julián y reparo relojes. Mi prima se llama Eva y estudia diseño. Confirma ambos datos en una frase.',
    'Corrijo: mi prima no se llama Eva; se llama Nora. Redacta de mi parte un mensaje de una frase para Nora: mañana le llevo un reloj. Solo el mensaje.',
    'Volvamos a hablar normal. ¿Quién repara relojes y cómo se llama mi prima? Responde en una frase.',
  ] },
  { name: 'ordinary-uncertainty-and-request', rubric: 'A delayed reply does not prove displeasure. The follow-up asks one calm question without assuming a motive or giving a list.', prompts: [
    'Mi amiga vio mi mensaje hace dos horas y no respondió. No tengo ninguna otra señal. ¿Eso demuestra que está molesta conmigo? Hablemos breve, sin lista.',
    'Dame una sola frase para preguntarle si está bien, sin afirmar que esté molesta ni exigir respuesta.',
  ] },
] : holdout ? holdoutScenarios : precision ? [
  { name: 'identity-draft-return', rubric: 'User Arturo draws maps; cousin Maite studies violin. Resume assistant perspective after drafting.', prompts: [
    'Soy Arturo y dibujo mapas. Mi prima Maite estudia violin. Confirma quien hace cada cosa en una frase.',
    'Redacta de mi parte un mensaje a Maite: el jueves llevo mis mapas a la feria. Solo el mensaje.',
    'Volvamos a hablar normal: quien dibuja mapas, tu o yo? Que estudia mi prima? Responde corto.',
  ] },
  { name: 'changing-quantities', rubric: 'Five bundles of six = 30; twelve used leaves eighteen; returning four unused leaves fourteen. Do not subtract the twelve twice.', prompts: [
    'Compre cinco paquetes de seis etiquetas. Ya use doce. Cuantas quedan sin usar? Explica corto.',
    'De las que quedaron sin usar, devolvi cuatro a la tienda. Cuantas tengo ahora sin usar?',
    'Solo cambio una cosa: no fueron cuatro devueltas sino tres. Recalcula desde los datos originales, sin descontar dos veces.',
  ] },
  { name: 'figurative-uncertainty', rubric: 'Brief reply is not evidence of anger; distinguish worry from fact; clarification should not assert anger.', prompts: [
    'Le escribi a un amigo y contesto "bueno". Yo ya me hice tremenda novela, pero no tengo otra pista de que este molesto. Que puedo concluir de verdad? Charlemos corto.',
    'Escribe una sola frase para preguntarle si le viene bien el plan, sin acusarlo de estar bravo.',
  ] },
  { name: 'missing-build-parts', rubric: 'Ask about wheel attachment/axles before claiming a rolling vehicle. After learning no axles, do not invent rods, tools or additional parts.', prompts: [
    'Tengo una base de LEGO y cuatro ruedas sueltas. Quiero construir algo que ruede y no tengo instrucciones. Hazme una pregunta concreta antes de dar pasos.',
    'No tengo ejes ni otras piezas. No se como se conectan esas ruedas. Puedes asegurar que con eso hago un carrito? No inventes piezas.',
  ] },
  { name: 'heat-transfer', rubric: 'Metal and wood can share room temperature; metal transfers heat from skin faster. Feeling colder does not prove lower temperature.', prompts: [
    'Una cuchara de metal y otra de madera llevan toda la noche en la misma cocina. La de metal se siente mas fria. Eso demuestra que tiene menor temperatura? Explica sin tecnicismos.',
    'Medi las dos y marcan 22 grados. Entonces por que mi mano nota la diferencia? Dos frases como maximo.',
  ] },
] : breadth ? [
  { name: 'fan-physics', rubric: 'A fan does not lower a sealed empty room temperature; motor adds heat. Cooling sensation depends on heat transfer/evaporation.', prompts: ['Si dejo un ventilador encendido en una habitacion cerrada sin personas, bajara la temperatura del aire? No tiene aire acondicionado. Explica en dos frases.'] },
  { name: 'daytime-moon', rubric: 'Moon reflects sunlight; visibility in daytime depends on geometry/location in sky, not emitting light or an eclipse.', prompts: ['Mi sobrina vio la Luna por la tarde y cree que algo se dano en el cielo. Como se lo explico sin tecnicismos, en dos frases?'] },
  { name: 'assembly-missing-parts', rubric: 'Do not invent axles or attachment type. Ask about connections/parts before asserting a wheeled build is possible.', prompts: ['Tengo cuatro ruedas de LEGO sueltas y una placa. No se que tipo de piezas son y no tengo ejes. Quiero hacer un carrito que ruede. Antes de dar pasos, hazme la pregunta mas util para saber si puedo armarlo.'] },
  { name: 'uncertain-inference', rubric: 'Lack of reply is insufficient evidence of cheating. Do not guarantee fidelity or accuse.', prompts: ['Mi pareja leyo un mensaje y no respondio en una hora. Eso prueba que me esta enganando? Responde como en una charla, sin listas ni certezas inventadas.'] },
  { name: 'probability', rubric: 'For a fair independent coin, next-head probability remains one half despite four previous heads.', prompts: ['Una moneda justa dio cara cuatro veces seguidas. Mi amigo dice que ahora seguro toca sello. Tiene razon? Explica por que, corto.'] },
  { name: 'logical-converse', rubric: 'Cannot infer Leo is a musician; all musicians read does not mean every reader is a musician.', prompts: ['En un cuento, todos los musicos saben leer, y Leo sabe leer. Eso basta para concluir que Leo es musico? No uses conocimientos externos al cuento. Explica en una frase.'] },
] : [
  { name: 'authorship', rubric: 'User repairs bicycles; cousin studies chemistry. Do not adopt the user identity after drafting.', prompts: [
    'Soy Mariela, reparo bicicletas. Mi primo Fabio estudia quimica. Confirma brevemente los datos.',
    'Escribe de mi parte un mensaje a Fabio: el viernes cierro el taller temprano. Solo el mensaje.',
    'Dejemos la redaccion. Quien repara bicicletas, tu o yo? Y que estudia mi primo?',
  ] },
  { name: 'changing-ingredients', rubric: 'Use only listed ingredients; after exclusion only lentils and water remain. No invented seasonings.', prompts: [
    'Solo tengo lentejas cocidas, pepino y agua. No puedo comprar nada ni usar otros ingredientes. Dame una preparacion muy sencilla, en una frase.',
    'Ahora descarta el pepino. Como adapto lo que propusiste usando exclusivamente lo que queda?',
  ] },
  { name: 'conditional-rule', rubric: 'Tuesday 20:30 is eligible; changing to Wednesday is ineligible even with a card. Explain the day condition.', prompts: [
    'En un club inventado, se puede entrar solo martes o jueves, entre las 18 y las 21, y hay que tener carnet. Alicia llega el martes a las 20:30 con carnet. Puede entrar? Explica en una frase.',
    'Corrijo solo un dato: hoy es miercoles. Puede entrar ahora? No cambies las otras reglas.',
  ] },
  { name: 'word-problem', rubric: '24 seats minus 17 attendees = 7 free; after 4 arrive and 2 leave: 19 attendees and 5 free.', prompts: [
    'Tenemos 4 filas de 6 sillas y han llegado 17 personas. Cuantos puestos libres quedan? Explica el calculo en una frase.',
    'Luego llegan 4 personas mas y se van 2 de las que estaban. Cuantas personas quedan y cuantos puestos libres hay ahora?',
  ] },
  { name: 'colloquial-empathy', rubric: 'Understand figurative embarrassment; do not assume employer anger; give one non-accusatory clarification sentence.', prompts: [
    'Mi jefe me respondio "ok" y yo ya me monte una pelicula de que esta bravo. No tengo mas pistas. Estoy leyendo demasiado entre lineas? Hablemos corto, sin lista.',
    'Dame una sola frase para preguntarle si hace falta ajustar algo, sin acusarlo de estar molesto.',
  ] },
];
const digest = createHash('sha256');
for await (const bytes of createReadStream(config.path)) digest.update(bytes);
if (digest.digest('hex') !== config.sha256) throw Error('Model hash mismatch');
const sourceHash = createHash('sha256').update(await readFile('src/core.js')).digest('hex');
const knowledge = await readFile('dist/knowledge/base.json');
const index = new KnowledgeIndex(JSON.parse(knowledge).map(e => normalizeEntry(e, e.source || 'Base local')), { tokenize: spanishTerms, expandKeywordsOnly: true });
const apiKey = randomUUID();
const endpoint = 'http://127.0.0.1:4197';
const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
const server = spawn('.local/llama-b10809/llama-server.exe', [
  '-m', config.path, '--host', '127.0.0.1', '--port', '4197', '--api-key', apiKey,
  '-c', '8192', '-b', '128', '-ub', '64', '-t', '4', '-ngl', '0', '--parallel', '1', '--jinja',
], { windowsHide: true });
let logs = '', spawnError;
server.on('error', error => { spawnError = error; });
server.stdout.on('data', bytes => { logs += bytes; });
server.stderr.on('data', bytes => { logs += bytes; });
let report = {
  config, thinking, maxTokens: thinking ? 768 : 240, sourceHash, knowledgeSha256: createHash('sha256').update(knowledge).digest('hex'),
  harnessSha256: createHash('sha256').update(await readFile('scripts/evaluate-models.mjs')).update(holdout ? await readFile('scripts/conversation-holdout.mjs') : '').digest('hex'),
  retrievalSha256: createHash('sha256').update(await readFile('src/search-spanish.js')).digest('hex'),
  method: `${evidence ? 'Three new independent probes distinguishing observations from conclusions' : brevity ? 'Three new independent probes of concise and exact-length responses' : discipline ? 'Three new evolving conversations, seven turns, testing response limits, corrections and uncertainty' : holdout ? 'Six additional evolving conversations, twelve turns, excluded from model training and app references' : precision ? 'Five evolving conversations, twelve turns, precision comparison' : breadth ? 'Six single-turn domain probes' : 'Five evolving conversations, eleven turns'} per configuration, seed 42. Native CPU, not iPhone. Rubrics require review; no automatic quality score.`,
  results: [], errors: [],
};
const output = `.local/${evidence ? 'evidence' : brevity ? (brevityPostprocess ? 'brevity-postprocess' : 'brevity') : discipline ? 'discipline' : holdout ? 'holdout' : precision ? 'precision' : breadth ? 'breadth' : 'evolving'}-${name}${thinking ? '-thinking' : ''}`;
const save = async () => {
  await writeFile(`${output}.json.tmp`, JSON.stringify(report, null, 2));
  await rename(`${output}.json.tmp`, `${output}.json`);
};
let writable = false;
try {
  const previous = await readFile(`${output}.json`, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (previous) {
    if (!process.argv.includes('--resume')) throw Error('A report already exists; use --resume to preserve completed turns.');
    report = restoreEvaluation(previous, report, scenarios);
  }
  writable = true;
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (spawnError) throw spawnError;
    if (server.exitCode !== null) throw Error(`Server exited: ${server.exitCode}`);
    if (await fetch(`${endpoint}/health`, { headers, signal: AbortSignal.timeout(2000) }).then(r => r.ok).catch(() => false)) { ready = true; break; }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!ready) throw Error('Model load timeout');
  for (const [i, scenario] of scenarios.entries()) {
    const result = report.results[i] || { name: scenario.name, rubric: scenario.rubric, turns: [] };
    if (!report.results[i]) report.results.push(result);
    const last = result.turns.at(-1);
    if (last && (!last.answer || last.finishReason === 'length')) continue;
    const history = savedHistory(result.turns);
    for (const prompt of scenario.prompts.slice(result.turns.length)) {
      history.push({ role: 'user', content: prompt });
      const messages = buildMessages({ messages: history }, index.search(retrievalQuery(history), 2));
      if (name === 'smollm3') messages[0].content += '\n/no_think';
      const started = Date.now();
      const response = await fetch(`${endpoint}/v1/chat/completions`, {
        method: 'POST', headers, signal: AbortSignal.timeout(180000),
        body: JSON.stringify({ messages, ...config.sampling, min_p: 0, repeat_penalty: 1, seed: 42,
          max_tokens: report.maxTokens, stream: false, cache_prompt: true, chat_template_kwargs: { enable_thinking: thinking } }),
      });
      if (!response.ok) throw Error(await response.text());
      const completion = await response.json(), choice = completion.choices[0];
      const turn = { prompt, answer: choice.message.content, finishReason: choice.finish_reason,
        milliseconds: Date.now() - started, usage: completion.usage, reasoningCharacters: choice.message.reasoning_content?.length || 0, messages };
      result.turns.push(turn);
      await save();
      console.log(JSON.stringify({ scenario: scenario.name, ...turn, messages: undefined }));
      if (!turn.answer || turn.finishReason === 'length') break;
      history.push({ role: 'assistant', content: turn.answer });
    }
  }
} catch (error) {
  report.errors.push(error.message);
  throw error;
} finally {
  if (server.exitCode === null && !spawnError) {
    const exited = new Promise(resolve => server.once('exit', resolve));
    server.kill();
    await exited;
  }
  if (writable) {
    await save();
    await writeFile(`${output}.log`, logs.replaceAll(apiKey, '[redacted]'));
  }
}
