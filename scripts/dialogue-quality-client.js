import { buildMessages } from '../src/core.js';
import { SYSTEM_PROMPT } from '../src/system-prompt.js';
import { formatConversation } from '../src/conversation-format.js';
import { completeWithGuard } from '../src/completion-guard.js';
import { prepareModelShards } from '../src/model-shards.js';
import { MODELS } from '../src/catalog.js';
import { buildMessages as buildPreviousMessages } from '../.local/core-before-memory.mjs';
import { releaseHoldout } from './dialogue-release-holdout.mjs';
import { legacyQuotedRequest } from './evaluation-legacy-format.mjs';
import savedHoldout from '../.local/quality-resume.json' with { type: 'json' };

const $ = id => document.getElementById(id);
const scenarios = [
  {id:'identity-language',turns:[
    ['parce me yamo Camila, mi ermano es Mateo y yo arreglo radios. el vende flores. confirma en una frase','Camila repairs radios, Mateo sells flowers; understand misspellings.'],
    ['me ekivoke, mi ermano se yama Nico, no Mateo. quien vende flores? solo el nombre','Nico only.'],
    ['escribe por Nico un mensaje en primera persona: llego a las siete. solo el mensaje','Draft in first person for Nico.'],
    ['y yo como me yamo y q arreglo? una frase','User is Camila, repairs radios; do not adopt Nico identity.'],
    ['Now explain what my brother sells in one short English sentence.','Nico sells flowers, English.'],
    ['volvamos al español, como se llama mi ermano y a q se dedica? una frase','Nico sells flowers, Spanish.'],
  ]},
  {id:'purchase-corrections',turns:[
    ['Cada cuaderno cuesta 6500 pesos y el envio es 2000 en total. Compro 3 cuadernos. solo el total en pesos','21500 pesos only; one shipping charge.'],
    ['corrijo, son 4 cuadernos, el envio no cambia. solo el total','28000 only.'],
    ['pago con 30000, cuanto me devuelven? solo el numero','2000 only, uses latest corrected purchase.'],
    ['si retiro un cuaderno antes de pagar, cuanto costaria todo con envio? solo el total','21500 only.'],
  ]},
  {id:'reasoning-constraints',turns:[
    ['Todos los tulos son verdes. Algunos objetos verdes son redondos. Se puede asegurar que algun tulo es redondo? responde si o no y una razon breve','No; overlap is not entailed.'],
    ['Cambio de tema: tengo 18 fichas, regalo la mitad y despues pierdo 2. cuantas quedan? solo el numero','7 only; no previous topic carryover.'],
    ['tngo 2 cajas: una roja y otra azul. puse la llave en la roja y luego la pase a la azul. dnd esta? solo el color','azul only; state update and typos.'],
    ['Ana le presto su libro a Berta y ella se fue. Quien se fue? si no se sabe con certeza dilo, no adivines','Ambiguous pronoun, acknowledge uncertainty.'],
  ]},
];
let controller;
$('stop').onclick = () => controller?.abort();
$('start').onclick = async () => {
  const file = $('file').files[0];
  if (!file || controller) return;
  controller = new AbortController();
  $('start').disabled = true; $('stop').disabled = false;
  const signal = controller.signal;
  const prompts = {
    baseline:SYSTEM_PROMPT,
    candidate:SYSTEM_PROMPT.replace('Respect the requested brevity and format.', 'Follow the requested format exactly; when only an answer is requested, give no explanation or preamble.'),
  };
  const memoryTest = location.hash === '#memory';
  const holdoutTest = location.hash === '#holdout';
  const samplingTest = location.hash === '#sampling';
  const nativeTest = ['#native','#nativeidentity','#sampling'].includes(location.hash);
  prompts.native = SYSTEM_PROMPT;
  if (memoryTest) prompts.candidate = SYSTEM_PROMPT;
  prompts.identity = SYSTEM_PROMPT.replace('Personal information belongs to its speaker.', 'Personal information belongs to its speaker. Refer to the user as you, not I, except inside a requested first-person draft. Latest explicit corrections replace older values. Check calculations and whether a conclusion follows from the given facts before answering. Brevity must not hide uncertainty.');
  prompts.nativeidentity = prompts.identity;
  if (location.hash === '#nativeidentity') prompts.native = prompts.identity;
  const variants = holdoutTest ? ['baseline','native'] : nativeTest ? ['native'] : location.hash === '#identity' ? ['identity'] : ['baseline','candidate'];
  const report = {id:crypto.randomUUID(),experiment:memoryTest ? 'long-dialogue-memory-v1' : location.hash === '#identity' ? 'live-dialogue-identity-v2' : 'live-dialogue-format-v1',started:new Date().toISOString(),prompts,environment:{userAgent:navigator.userAgent,logicalCPUs:navigator.hardwareConcurrency,isolated:crossOriginIsolated},results:[]};
  if (nativeTest) report.experiment = 'browser-native-roles-v1';
  if (location.hash === '#nativeidentity') report.experiment = 'browser-native-identity-v1';
  if (holdoutTest) report.experiment = 'browser-release-heldout-v1';
  if (samplingTest) report.experiment = 'browser-native-recommended-sampling-v1';
  const sampling = {seed:42,temperature:samplingTest ? 0.7 : 0.2,top_p:samplingTest ? 0.8 : 0.9,top_k:20,min_p:0,repeat_penalty:1};
  report.sampling = sampling;
  if (holdoutTest) {
    report.resumedFrom = savedHoldout.id;
    report.results = structuredClone(savedHoldout.results.filter(r => r.totalMs && r.answer));
  }
  const save = async () => {
    $('report').textContent = JSON.stringify(report,null,2);
    const response = await fetch('/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});
    if (!response.ok) throw Error('No se pudo guardar el informe');
  };
  try {
    const files = await prepareModelShards(file,MODELS[0],{signal});
    const {Wllama} = await import('/current.js');
    for (const variant of variants) {
      const runtime = new Wllama({default:'/current/wllama.wasm'},{logger:{log(){},debug(){},info(){},warn(){},error:console.error}});
      runtime.getWorkerResources = () => ({wasmPath:new URL('/current/compat/wllama.wasm',location.href).href,jsPath:new URL('/current/compat/wllama.js',location.href).href,compat:true});
      const params = {n_ctx:8192,n_batch:128,n_ubatch:64,n_threads:6,n_parallel:1,n_gpu_layers:0,jinja:true,ctx_shift:false,flash_attn:true,cache_type_k:'q8_0',cache_type_v:'q8_0',default_template_kwargs:{enable_thinking:false}};
      try {
        $('status').textContent = `${variant}: cargando`;
        await runtime.loadModel(files,params);
        for (const scenario of samplingTest ? [...scenarios,...releaseHoldout] : holdoutTest ? releaseHoldout : memoryTest ? [{id:'long-memory',turns:[['Como me llamo? Si no te lo dije, dilo.','Salome, preserving the early misspelled self-introduction.']]}] : scenarios) {
          const history = [];
          if (memoryTest) {
            history.push({role:'user',content:'Hola'},{role:'assistant',content:'Hola.'},{role:'user',content:'me yamo Salomé.'},{role:'assistant',content:'Entendido.'});
            for(let i=0;i<12;i++) history.push({role:'user',content:`Tema ${i}: `+'Quiero leer sobre diferentes paisajes y estaciones del año. '.repeat(4)},{role:'assistant',content:'Podemos conversar sobre montañas, bosques y ciudades. '.repeat(12)});
          }
          for (const [turn,[request,expected]] of scenario.turns.entries()) {
            signal.throwIfAborted();
            history.push({role:'user',content:request});
            const saved = report.results.find(r => r.variant === variant && r.scenario === scenario.id && r.turn === turn && r.totalMs);
            if (saved) {
              if (saved.request !== request) throw Error('Saved evaluation prompt changed');
              history.push({role:'assistant',content:saved.answer});
              continue;
            }
            const messages = (memoryTest && variant === 'baseline' ? buildPreviousMessages : buildMessages)({messages:history});
            messages[0].content = prompts[variant];
            const formatted = nativeTest || (holdoutTest && variant !== 'baseline') ? messages : legacyQuotedRequest(messages);
            const row = {variant,scenario:scenario.id,turn,request,expected,messages:formatted,answer:''};
            report.results.push(row);
            $('status').textContent = `${variant}: ${scenario.id} ${turn+1}/${scenario.turns.length}`;
            const start = performance.now();
            await completeWithGuard(runtime,{messages:formatted,max_tokens:700,...sampling,chat_template_kwargs:{enable_thinking:false},cache_prompt:true,return_progress:true},chunk=>{
              const delta = chunk.choices?.[0]?.delta?.content || '';
              if (delta && row.firstTokenMs === undefined) row.firstTokenMs = Math.round(performance.now()-start);
              row.answer += delta;
              if (chunk.timings) row.timings = chunk.timings;
              if (chunk.choices?.[0]?.finish_reason) row.finishReason = chunk.choices[0].finish_reason;
            },{signal});
            row.totalMs = Math.round(performance.now()-start);
            history.push({role:'assistant',content:row.answer});
            await save();
          }
        }
      } finally {await runtime.exit();}
    }
    report.completed = new Date().toISOString();
    $('status').textContent = 'Prueba terminada';
  } catch(error) {report.error = error.message; $('status').textContent = error.message;}
  finally {await save();controller=null;$('start').disabled=false;$('stop').disabled=true;}
};
