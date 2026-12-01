import { withDeadline } from '../src/model-loading.js';
import { completeWithGuard } from '../src/completion-guard.js';
import { prepareModelShards } from '../src/model-shards.js';
import { MODELS } from '../src/catalog.js';

const $ = id => document.getElementById(id);
let controller;
$('file').multiple = true;
$('stop').onclick = () => controller?.abort();
$('start').onclick = async () => {
  const file = $('file').files[0];
  let files = [...$('file').files];
  if (!file || controller) return;
  controller = new AbortController();
  const signal = controller.signal;
  $('start').disabled = $('file').disabled = true;
  $('stop').disabled = false;
  const report = { id:crypto.randomUUID(), experiment:'compat-activation', started:new Date().toISOString(), file:{name:file.name,bytes:file.size}, environment:{userAgent:navigator.userAgent,isolated:crossOriginIsolated,jspi:typeof WebAssembly.Suspending === 'function'}, results:[] };
  const save = async () => {
    $('report').textContent = JSON.stringify(report,null,2);
    await fetch('/report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)});
  };
  try {
    if (location.hash.includes('virtual')) files = await prepareModelShards(file, MODELS[0], { signal });
    const { Wllama } = await import(/* @vite-ignore */ '/current.js');
    for (const warmup of [true,false]) {
      signal.throwIfAborted();
      const row = { warmup, logs:[], reads:[] };
      report.results.push(row);
      const tr = document.createElement('tr');
      const cells = Array.from({length:4},()=>{const td=document.createElement('td');tr.append(td);return td;});
      cells[0].textContent = `Compat / warmup ${warmup}`; $('rows').append(tr);
      const started = performance.now();
      const log = (...args) => {
        row.logs.push({ms:Math.round(performance.now()-started),text:args.map(a=>typeof a==='string'?a:JSON.stringify(a)).join(' ').slice(0,1500)});
        row.logs = row.logs.slice(-80);
      };
      const runtime = new Wllama({default:'/current/wllama.wasm'},{logger:{log,debug:log,info:log,warn:log,error:log}});
      // Exercise the actual Safari compatibility binary on any test browser.
      runtime.getWorkerResources = () => ({wasmPath:new URL('/current/compat/wllama.wasm',location.href).href,jsPath:new URL('/current/compat/wllama.js',location.href).href,compat:true});
      const params = {n_ctx:8192,n_batch:128,n_ubatch:64,n_threads:location.hash.includes('single')?1:4,n_parallel:1,n_gpu_layers:0,jinja:true,ctx_shift:false,flash_attn:true,cache_type_k:'q8_0',cache_type_v:'q8_0',warmup,default_template_kwargs:{enable_thinking:false}};
      row.params = params;
      const timer = setInterval(()=>{cells[1].textContent=`${Math.round((performance.now()-started)/1000)} s`; save().catch(()=>{});},3000);
      try {
        $('status').textContent = `Compat: activando (warmup ${warmup})`;
        row.files = files.map(f=>({name:f.name,bytes:f.size}));
        for (const f of files) f.slice = (start,end,type) => {row.reads.push({name:f.name,start,end});row.reads=row.reads.slice(-20);return Blob.prototype.slice.call(f,start,end,type);};
        await withDeadline(()=>runtime.loadModel(files,params),60000,'Carga agotada',signal);
        row.loadMs = Math.round(performance.now()-started);
        row.loaded = runtime.isModelLoaded();
        cells[2].textContent = row.loaded ? 'Activo' : 'No activo';
        $('status').textContent = 'Comprobando respuesta';
        row.answer='';
        await completeWithGuard(runtime,{messages:[{role:'user',content:'Responde solo: listo.'}],seed:42,max_tokens:16,temperature:0,cache_prompt:true},chunk=>{
          row.answer+=chunk.choices?.[0]?.delta?.content||'';cells[3].textContent=row.answer;
        },{signal,firstTokenMs:60000,idleMs:30000});
        row.totalMs=Math.round(performance.now()-started);
      } catch(error) {row.error=error.message;cells[3].textContent=error.message;}
      finally {clearInterval(timer);await withDeadline(()=>runtime.exit(),5000,'Cierre agotado').catch(()=>{});await save();}
    }
    report.completed = new Date().toISOString();
    $('status').textContent = 'Prueba terminada';
  } catch(error) {report.error=error.message;$('status').textContent=error.message;}
  finally {await save();controller=null;$('start').disabled=$('file').disabled=false;$('stop').disabled=true;}
};
