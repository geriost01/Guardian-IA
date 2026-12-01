import { buildMessages, utf8Size } from '../src/core.js';
import { completeWithGuard } from '../src/completion-guard.js';
import { prepareModelShards } from '../src/model-shards.js';
import { MODELS } from '../src/catalog.js';
import { formatConversation } from '../src/conversation-format.js';
import { legacyQuotedRequest } from './evaluation-legacy-format.mjs';

const $ = id => document.getElementById(id);
const histories = [
  [{role:'user',content:'Soy Nuria, arreglo relojes; Leo cocina.'},{role:'assistant',content:'Nuria arregla relojes y Leo cocina.'},{role:'user',content:'Me equivoque: Leo arregla bicicletas, no cocina. Quien arregla relojes y que hace Leo? Una frase.'}],
  [{role:'user',content:'Me llamo Vera. Mi hermano se llama Hugo.'},{role:'assistant',content:'Hola, Vera.'},{role:'user',content:'Escribe por Hugo: soy Hugo y llego a las siete.'},{role:'assistant',content:'Soy Hugo y llego a las siete.'},{role:'user',content:'como me llamo yo y como se llama mi hermano? responde en una frase'}],
  [{role:'user',content:'Quiero hablar de mi vecino.'},{role:'assistant',content:'Cuentame.'},{role:'user',content:'cambio d tema parce, toy celoso xq mi novia no contesta, sera q ya no me kiere? consejo breve sin inventar lo q piensa'}],
  [{role:'user',content:'Hola, quiero aprender ciencia.'},{role:'assistant',content:'Que tema te interesa?'},{role:'user',content:'Explain how an electric fan works in one short sentence.'}],
];
const extendedHistories = [
  [{role:'user',content:'Soy Clara y trabajo como enfermera.'},{role:'assistant',content:'Hola, Clara.'},{role:'user',content:'Redacta por mi un mensaje en primera persona para mi jefe: llegare diez minutos tarde. Solo el mensaje.'}],
  [{role:'user',content:'Tengo 20 tornillos.'},{role:'assistant',content:'Tienes 20 tornillos.'},{role:'user',content:'Corrijo, tengo 12, no 20. Si uso 5, cuantos me quedan? Solo el numero.'}],
  [{role:'user',content:'Cada cuaderno cuesta 6500 pesos y el envio es 2000 en total.'},{role:'assistant',content:'Entendido.'},{role:'user',content:'parce si compro 3 cuadernos cuanto pago con el envio? solo el total en pesos'}],
];
// Freeze the old formatter so comparisons remain reproducible after deployment.
function baseline(messages) {
  if (['#native','#sampling'].includes(location.hash)) return legacyQuotedRequest(messages);
  if (messages.length <= 2 || messages[0]?.role !== 'system' || messages.at(-1)?.role !== 'user') return messages;
  const history = messages.slice(1).map(({role,content}) => ({role,content}));
  const content = `Conversacion en orden. Cada texto pertenece a su autor; un borrador por encargo no cambia su identidad.\n${JSON.stringify(history)}\n\nResponde al ultimo mensaje del usuario, sin continuar el registro JSON.`;
  return utf8Size(messages[0].content) + utf8Size(content) + 128 > 7200 ? messages : [messages[0],{role:'user',content}];
}
function candidate(messages) {
  if (['#native','#sampling'].includes(location.hash)) return messages;
  if (location.hash === '#quality') return formatConversation(messages);
  const result = baseline(messages);
  if (result === messages) return result;
  if (['#prefix','#anchor'].includes(location.hash)) {
    const content = `Conversacion en orden. Cada texto pertenece a su autor; un borrador por encargo no cambia su identidad.\nResponde al ultimo mensaje del usuario, sin continuar el registro JSON.\n${JSON.stringify(messages.slice(1).map(({role,content})=>({role,content})))}${location.hash === '#anchor' ? '\n\nRespuesta:' : ''}`;
    return utf8Size(messages[0].content) + utf8Size(content) + 128 > 7200 ? messages : [messages[0],{role:'user',content}];
  }
  if (location.hash === '#identity') {
    const content = `Ordered dialogue; preserve each speaker's identity, including when writing drafts for others.\n${JSON.stringify(messages.slice(1).map(({role,content})=>({role,content})))}\n\nAnswer the last user message as Guardian, not as the user. Do not continue the JSON.`;
    return utf8Size(messages[0].content) + utf8Size(content) + 128 > 7200 ? messages : [messages[0],{role:'user',content}];
  }
  return [result[0], {role:'user',content:result[1].content
    .replace('Conversacion en orden. Cada texto pertenece a su autor; un borrador por encargo no cambia su identidad.', 'Conversation in order. Each text belongs to its author; a draft written on behalf of someone does not change their identity.')
    .replace('Responde al ultimo mensaje del usuario, sin continuar el registro JSON.', 'Answer the last user message without continuing the JSON record.')}];
}
let controller;
$('stop').onclick = () => controller?.abort();
$('start').onclick = async () => {
  const file = $('file').files[0];
  if (!file || controller) return;
  controller = new AbortController();
  const signal = controller.signal;
  $('start').disabled = true;
  $('stop').disabled = false;
  const report = {id:crypto.randomUUID(),experiment:`conversation-wrapper-${location.hash.slice(1) || 'translation'}`,started:new Date().toISOString(),environment:{userAgent:navigator.userAgent,logicalCPUs:navigator.hardwareConcurrency,isolated:crossOriginIsolated},results:[]};
  const save = async () => {
    $('report').textContent = JSON.stringify(report,null,2);
    const response = await fetch('/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});
    if (!response.ok) throw Error('No se pudo guardar el informe');
  };
  try {
    const files = await prepareModelShards(file,MODELS[0],{signal});
    const {Wllama} = await import('/current.js');
    // ABBA order for the cold and warm timing case; middle runs also check quality.
    for (const [run,variant] of (location.hash === '#quality' ? ['baseline','candidate'] : ['baseline','candidate','candidate','baseline']).entries()) {
      const runtime = new Wllama({default:'/current/wllama.wasm'},{logger:{log(){},debug(){},info(){},warn(){},error:console.error}});
      runtime.getWorkerResources = () => ({wasmPath:new URL('/current/compat/wllama.wasm',location.href).href,jsPath:new URL('/current/compat/wllama.js',location.href).href,compat:true});
      const params = {n_ctx:8192,n_batch:128,n_ubatch:64,n_threads:6,n_parallel:1,n_gpu_layers:0,jinja:true,ctx_shift:false,flash_attn:true,cache_type_k:'q8_0',cache_type_v:'q8_0',default_template_kwargs:{enable_thinking:false}};
      try {
        $('status').textContent = `${run+1}/4 ${variant}: cargando`;
        await runtime.loadModel(files,params);
        const cases = ['#native','#sampling'].includes(location.hash) ? histories.slice(0,1) : location.hash === '#quality' ? extendedHistories : run === 1 || run === 3 ? histories : histories.slice(0,1);
        for (const [index,history] of cases.entries()) {
          const format = variant === 'candidate' ? candidate : baseline;
          for (const phase of location.hash !== '#quality' && index === 0 ? ['cold','warm'] : ['quality']) {
            const row = {run,variant,index,phase,answer:'',params};
            const historyToUse = phase === 'warm' ? [...history,{role:'assistant',content:report.results.at(-1).answer},{role:'user',content:'Y quien arregla bicicletas? Solo el nombre.'}] : history;
            row.messages = format(buildMessages({messages:historyToUse}));
            report.results.push(row);
            $('status').textContent = `${run+1}/4 ${variant}: ${index} ${phase}`;
            row.sampling = {temperature: variant === 'candidate' && location.hash === '#sampling' ? 0.7 : 0.2, top_p: variant === 'candidate' && location.hash === '#sampling' ? 0.8 : 0.9};
            const start = performance.now();
            await completeWithGuard(runtime,{messages:row.messages,max_tokens:700,seed:42,...row.sampling,top_k:20,min_p:0,repeat_penalty:1,chat_template_kwargs:{enable_thinking:false},cache_prompt:true,return_progress:true},chunk=>{
              const delta = chunk.choices?.[0]?.delta?.content || '';
              if (delta && row.firstTokenMs === undefined) row.firstTokenMs = Math.round(performance.now()-start);
              row.answer += delta;
              if (chunk.timings) row.timings = chunk.timings;
            },{signal});
            row.totalMs = Math.round(performance.now()-start);
            await save();
          }
        }
      } finally { await runtime.exit(); }
    }
    report.completed = new Date().toISOString();
    $('status').textContent = 'Prueba terminada';
  } catch(error) { report.error = error.message; $('status').textContent = error.message; }
  finally { await save(); controller = null; $('start').disabled = false; $('stop').disabled = true; }
};
