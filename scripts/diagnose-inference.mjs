import { build } from 'esbuild';
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';
import { buildMessages, KnowledgeIndex, normalizeEntry, retrievalQuery } from '../src/core.js';

let cases = [
  [{ role: 'user', content: 'Me llamo Daniela y mi proyecto se llama Brisa. Presupuesto 90 pesos. Confirma en una frase.' }, { role: 'assistant', content: 'Te llamas Daniela, tu proyecto es Brisa y tienes 90 pesos de presupuesto.' }, { role: 'user', content: 'Corrijo: el presupuesto son 120 pesos. Como me llamo, como se llama el proyecto y cuanto puedo gastar?' }],
  [{ role: 'user', content: 'Soy Andres. Mi hermana Valentina, a quien llamo Mona, vive conmigo en Pereira.' }, { role: 'assistant', content: 'Tú y Valentina viven en Pereira.' }, { role: 'user', content: 'Ojo, me enrede: yo vivo en Manizales; ella sigue en Pereira. Dime quien vive en cada ciudad.' }],
  [{ role: 'user', content: 'No tomo cafe ni leche. Me gustan el te y la avena preparada con agua.' }, { role: 'assistant', content: 'Podrías elegir té para desayunar.' }, { role: 'user', content: 'Ahora tampoco quiero te. Cual de las opciones que mencione queda? Responde en una frase.' }],
];
const replay = process.argv.includes('--replay');
const knowledge = new KnowledgeIndex(JSON.parse(await readFile('dist/knowledge/base.json','utf8')).map(e=>normalizeEntry(e)));
if (replay) {
 const source=JSON.parse(await readFile('.local/conversation-quality-qwen3-17-greedy-holdout.json','utf8'));
 cases=source.scenarios.slice(0,2).flatMap(s=> {
  const history=[], requests=[];
  for(const t of s.turns) {history.push({role:'user',content:t.prompt});if(t.status==='completed') requests.push(structuredClone(history));history.push({role:'assistant',content:t.answer});}
  return requests;
 });
}
const bundle = await build({ stdin: { contents: `import { Wllama } from '@wllama/wllama';
window.initialize = async () => {
 const runtime = new Wllama({default:'/runtime/wllama.wasm'}, {logger:{log(){},debug(){},info(){},warn:console.warn,error:console.error}});
 runtime.setCompat({wasm:'/runtime/compat/wllama.wasm',worker:'/runtime/compat/wllama.js'});
 await runtime.loadModel([await (await fetch('/model')).blob()], {n_ctx:8192,n_batch:128,n_ubatch:64,n_threads:4,n_gpu_layers:0,jinja:true,ctx_shift:false,default_template_kwargs:{enable_thinking:false}});
 window.runtime=runtime;
 return {template:runtime.getChatTemplate(),context:runtime.getLoadedContextInfo()};
};`, resolveDir: process.cwd() }, bundle:true, format:'esm', write:false, platform:'browser' });
const nativeLog = [];
const native = spawn('.local/llama-b10809/llama-server.exe', ['-m','.local/qwen3-17.gguf','--host','127.0.0.1','--port','4189','-c','8192','-b','128','-ub','64','-t','4','-ngl','0','--jinja','--no-context-shift'], {windowsHide:true});
native.stdout.on('data', b => nativeLog.push(b.toString()));
native.stderr.on('data', b => nativeLog.push(b.toString()));
const server = http.createServer(async (req,res) => {
 res.setHeader('Cross-Origin-Opener-Policy','same-origin'); res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
 if(req.url==='/') {res.setHeader('Content-Type','text/html');res.end('<script type="module" src="/diagnostic.js"></script>');return;}
 if(req.url==='/diagnostic.js') {res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
 if(req.url==='/model') {createReadStream('.local/qwen3-17.gguf').pipe(res);return;}
 const paths={'/runtime/wllama.wasm':'dist/runtime/wllama.wasm','/runtime/compat/wllama.wasm':'dist/runtime/compat/wllama.wasm','/runtime/compat/wllama.js':'dist/runtime/compat/wllama.js'};
 if(!paths[req.url]) {res.writeHead(404).end();return;}
 res.setHeader('Content-Type',req.url.endsWith('.wasm')?'application/wasm':'text/javascript');createReadStream(paths[req.url]).pipe(res);
});
let browser;
const cacheProbe = process.argv.includes('--cache-probe');
const report = {model:'qwen3-17', native:'llama.cpp b10809', browser:'wllama 3.6.1', results:[]};
const save = () => writeFile(`.local/inference-diagnosis${replay ? '-replay' : cacheProbe ? '-cache' : ''}.json`,JSON.stringify(report,null,2));
try {
 await new Promise(r=>server.listen(4190,'127.0.0.1',r));
 for(let i=0;i<120;i++) {if(await fetch('http://127.0.0.1:4189/health').then(r=>r.ok).catch(()=>false))break;await new Promise(r=>setTimeout(r,500));}
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage();
 page.on('pageerror',e=>console.error(e.message));
 await page.goto('http://127.0.0.1:4190');await page.waitForFunction(()=>!!window.initialize);
 report.metadata=await page.evaluate(()=>window.initialize());
 for(const variant of replay ? ['no-cache'] : cacheProbe ? ['minimal-no-cache','minimal','minimal-no-cache','minimal'] : ['guardian','minimal','no-cache']) {
  for(const [index,history] of cases.entries()) {
   const messages=variant.startsWith('minimal')?[{role:'system',content:'Eres un asistente útil. Responde en español.'},...history]:buildMessages({messages:history},replay?knowledge.search(retrievalQuery(history),2):[]);
   const options={messages,stream:false,max_tokens:180,temperature:0,top_p:0.9,top_k:20,repeat_penalty:1.12,seed:42,chat_template_kwargs:{enable_thinking:false},cache_prompt:!variant.endsWith('no-cache')};
   for(const backend of ['native','browser']) {
    const start=Date.now();
    const response=backend==='native'?await fetch('http://127.0.0.1:4189/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(options),signal:AbortSignal.timeout(180000)}).then(r=>r.json()):await page.evaluate(options=>window.runtime.createChatCompletion(options),options);
    const row={variant,index,backend,options,response,ms:Date.now()-start};report.results.push(row);await save();console.log(JSON.stringify({variant,index,backend,answer:response.choices?.[0]?.message,ms:row.ms}));
   }
  }
 }
} finally {await save();await writeFile('.local/inference-native.log',nativeLog.join(''));await browser?.close();server.close();native.kill();}
