import { Wllama } from '@wllama/wllama';
import { buildMessages } from '../src/core.js';
import { completeWithGuard } from '../src/completion-guard.js';
import saved from '../.local/quality-round2-resume.json' with {type:'json'};

const $ = id => document.getElementById(id);
// New scenarios fixed before either model is run. No expected answers enter inference.
const scenarios = [
  ['identidad', [
    'parce me yamo Dalia y arreglo zapatos. mi primo Beto vende jugos. confirmame quien ase q, cortico',
    'me ekivoke el primo se yama Ivan. escribi por el: hoy no abro el puesto. solo el aviso',
    'ya no redactes. q ago yo y q ase mi primo? no te confundas conmigo',
    'Now tell me my cousin\'s name and job in one short sentence.'
  ]],
  ['restricciones', [
    'se me olvidan las vueltas parce. solo tengo lapiz y una hoja, sin celu ni reloj. como recuerdo regar la mata y barrer? dame algo q pueda hacer con eso',
    'no tengo mesa tampoco. adaptalo sin comprar nada',
    'agrega darle comida al gato. listame las 3 tareas sin inventar horarios',
    'Translate only that task list into English.'
  ]],
  ['cantidades', [
    'tngo 36 tapas, regalo la tercera parte y pierdo 4. cuantas qdan? solo el numero',
    'perdon al principio eran 45, lo demas igual. cuantas quedan?',
    'guardo 8 de esas en una bolsa. cuantas tengo en total contando las de afuera y las de la bolsa?',
    'y afuera cuantas? solo el numero'
  ]],
  ['sentido', [
    'mi pana dijo "ahorita caigo". quiere decir q se cayo al piso? explicame cortico',
    'Le escribo: llevo 20 min esperando. ayudame a decirle q me avise si se demora, sin insultos ni inventar por q no llega',
    'Si no contesta eso prueba q esta bravo conmigo? responde sin adivinar',
    'Can you explain the difference between "I am bored" and "I am boring"? Explain in Spanish with two short examples.'
  ]],
];
let runtime, controller, history = [], report;
const params = {n_ctx:8192,n_batch:128,n_ubatch:64,n_threads:6,n_parallel:1,n_gpu_layers:0,jinja:true,ctx_shift:false,flash_attn:true,cache_type_k:'q8_0',cache_type_v:'q8_0',default_template_kwargs:{enable_thinking:false}};
const state = text => $('status').textContent = text;
const save = async () => {
  $('report').textContent = JSON.stringify(report,null,2);
  const response = await fetch('/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});
  if (!response.ok) throw Error('No se pudo guardar la prueba');
};
const line = (role,text) => {const p=document.createElement('p');p.textContent=role+': '+text;$('conversation').append(p);return p;};
function controls(busy) {for(const id of ['load','run','send','reset','file','model'])$(id).disabled=busy; $('stop').disabled=!busy;}
async function answer(request,scenario='manual') {
  history.push({role:'user',content:request});line('Usuario',request);
  const shown=line('Guardián','');
  const messages=buildMessages({messages:history});
  const row={scenario,request,messages,answer:'',sampling:report.model==='lfm26'?{temperature:.1,top_p:1,top_k:50,min_p:0,repeat_penalty:1.1,seed:42}:{temperature:0.7,top_p:0.8,top_k:20,min_p:0,repeat_penalty:1,seed:42,...(report.model==='qwen35'?{presence_penalty:1.5}:{})}};
  report.results.push(row); const start=performance.now();
  await completeWithGuard(runtime,{messages,max_tokens:report.model==='lfm26'?1536:700,...row.sampling,chat_template_kwargs:{enable_thinking:report.model==='lfm26'},cache_prompt:true,return_progress:true},chunk=>{
    row.reasoningCharacters=(row.reasoningCharacters||0)+(chunk.choices?.[0]?.delta?.reasoning_content?.length||0);
    const delta=chunk.choices?.[0]?.delta?.content||'';
    if(delta&&row.firstTokenMs===undefined)row.firstTokenMs=Math.round(performance.now()-start);
    row.answer+=delta;shown.textContent='Guardián: '+row.answer;
    if(chunk.timings)row.timings=chunk.timings;
    if(chunk.choices?.[0]?.finish_reason)row.finishReason=chunk.choices[0].finish_reason;
  },{signal:controller.signal});
  row.totalMs=Math.round(performance.now()-start);history.push({role:'assistant',content:row.answer});await save();
}
$('load').onclick=async()=>{
  if(!$('file').files.length)return;
  controls(true);state('Cargando');
  report={id:crypto.randomUUID(),model:$('model').value,started:new Date().toISOString(),method:'Actual Chrome browser, local WASM inference; native roles; no retrieval, answer lookup or calculator. Actual generated answers retained in conversation.',params,results:[],environment:{userAgent:navigator.userAgent,isolated:crossOriginIsolated}};
  if(report.model==='qwen3'){report.resumedFrom=saved.id;report.results=structuredClone(saved.results);}
  try {
    await runtime?.exit();runtime=new Wllama({default:'/runtime/wllama.wasm'},{logger:{log(){},debug(){},info(){},warn(){},error:console.error}});
    runtime.getWorkerResources=()=>({wasmPath:new URL('/runtime/compat/wllama.wasm',location.href).href,jsPath:new URL('/runtime/compat/wllama.js',location.href).href,compat:true});
    const files=[...$('file').files].sort((a,b)=>a.name.localeCompare(b.name));
    report.files=files.map(f=>({name:f.name,bytes:f.size}));
    const start=performance.now();await runtime.loadModel(files,params);report.loadMs=Math.round(performance.now()-start);report.runtime=Wllama.getLibllamaVersion();history=[];state('Listo');await save();
  }catch(e){report.error=e.message;state('Error: '+e.message);await save();}finally{controls(false);}
};
$('run').onclick=async()=>{
  if(!runtime)return;controls(true);controller=new AbortController();
  try {for(const [id,turns] of scenarios){history=[];for(const [i,request]of turns.entries()){const previous=report.results.find(r=>r.scenario===id&&r.request===request&&r.totalMs);if(previous){history.push({role:'user',content:request},{role:'assistant',content:previous.answer});line('Usuario (registro anterior)',request);line('Guardián (registro anterior)',previous.answer);continue;}state(id+' '+(i+1)+'/4');await answer(request,id);}}report.completed=new Date().toISOString();state('Prueba terminada');}
  catch(e){report.error=e.message;state('Error: '+e.message);}finally{await save();controller=null;controls(false);}
};
$('form').onsubmit=async e=>{e.preventDefault();const text=$('prompt').value.trim();if(!text||!runtime)return;$('prompt').value='';controls(true);controller=new AbortController();state('Generando');try{await answer(text);state('Listo');}catch(e){state(e.message);}finally{controller=null;controls(false);}};
$('reset').onclick=()=>{history=[];$('conversation').textContent='';state('Listo');};
$('stop').onclick=()=>controller?.abort();
