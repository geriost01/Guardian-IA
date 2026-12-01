import { build } from 'esbuild';
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, writeFile, readdir, access } from 'node:fs/promises';
import { chromium, webkit } from '@playwright/test';
import { createHash } from 'node:crypto';
import { buildMessages } from '../src/core.js';
import { parityRequests, runNativeParity } from './runtime-parity.mjs';

const newer = process.argv.includes('--qwen35');
const gemma = process.argv.includes('--gemma4');
const phi = process.argv.includes('--phi4');
const q5 = process.argv.includes('--q5');
const ministral = process.argv.includes('--ministral');
const smollm3 = process.argv.includes('--smollm3');
const parity = process.argv.includes('--parity');
const discipline = process.argv.includes('--discipline');
const brevityPostprocess = process.argv.includes('--brevity-postprocess');
const brevity = process.argv.includes('--brevity') || brevityPostprocess;
const evidence = process.argv.includes('--evidence');
if(parity && [gemma,phi,newer,q5,ministral,smollm3,discipline,brevity,evidence].some(Boolean)) throw Error('Parity uses the production Q4 model only');
if([gemma,phi,newer,q5,ministral,smollm3].filter(Boolean).length>1) throw Error('Select only one candidate model');
const heldout = gemma || phi || q5 || parity || ministral || smollm3 || discipline || brevity || evidence;
const thinking = process.argv.includes('--thinking');
if(thinking && !gemma) throw Error('Thinking trial requires --gemma4');
const official = process.argv.includes('--official');
const kind = process.argv.includes('--webkit') ? 'webkit' : 'chromium';
const model = smollm3 ? '.local/smollm3-3b-q4.gguf' : ministral ? '.local/ministral3-3b-q4.gguf' : q5 ? '.local/qwen3-4b-q5.gguf' : phi ? '.local/phi4-mini-q4.gguf' : gemma ? '.local/gemma4-e2b-q4.gguf' : newer ? '.local/qwen35-4b-q4.gguf' : '.local/qwen3-4b-q4.gguf';
const modelBytes = smollm3 ? 1915305312 : ministral ? 2146497824 : q5 ? 2889513696 : phi ? 2491874688 : gemma ? 3106738272 : newer ? 3013027808 : 2497280736;
const output = evidence ? `.local/evidence-qwen3-${kind}.json` : brevity ? `.local/${brevityPostprocess ? 'brevity-postprocess' : 'brevity'}-qwen3-${kind}.json` : discipline ? `.local/discipline-qwen3-${kind}.json` : smollm3 ? `.local/candidate-smollm3-${kind}.json` : ministral ? `.local/candidate-ministral3-${kind}.json` : parity ? `.local/runtime-parity-${kind}.json` : q5 ? `.local/candidate-qwen3-q5-${kind}.json` : `.local/candidate-${phi ? 'phi4-' : gemma ? 'gemma4-' : newer ? 'qwen35-' : ''}q4-${kind}${official ? '-official' : ''}${thinking ? '-thinking' : ''}.json`;
try {
 await access(output);
 throw Error(`A report already exists: ${output}. Preserve it before starting another trial.`);
} catch(error) {
 if(error.code !== 'ENOENT') throw error;
}
const results = { model, kind, startedAt: new Date().toISOString(), method: 'Isolated browser engine trial; not the full app, physical iPhone or audio input.', turns: [], errors: [] };
if(heldout) {
 const digest=createHash('sha256');
 for await(const bytes of createReadStream(model)) digest.update(bytes);
 results.sha256=digest.digest('hex');
 const expected=smollm3 ? '8334b850b7bd46238c16b0c550df2138f0889bf433809008cc17a8b05761863e' : ministral ? 'fd46fc371ff0509bfa8657ac956b7de8534d7d9baaa4947975c0648c3aa397f4' : (parity || discipline || brevity || evidence) ? '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e' : q5 ? '66713ce35a58a82fe87642d4ec13425bf9b9a46800fff5c49a665ef5701439dc' : phi ? '01999f17c39cc3074afae5e9c539bc82d45f2dd7faa3917c66cbef76fce8c0c2' : '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8';
 if(results.sha256!==expected) throw Error('Candidate model hash mismatch');
 results.coreSha256=createHash('sha256').update(await readFile('src/core.js')).digest('hex');
}
const params = { n_ctx:8192, n_batch:128, n_ubatch:64, n_threads:4, n_parallel:1, n_gpu_layers:0, jinja:true, ctx_shift:false, flash_attn:true, cache_type_k:'q8_0', cache_type_v:'q8_0', default_template_kwargs:{enable_thinking:false} };
const bundle = await build({ stdin: { contents:`import {Wllama} from '@wllama/wllama';
import {ModelVault} from './src/vault.js';
window.load = async params => {
 const r = new Wllama({default:'/runtime/wllama.wasm'},{logger:{log(){},debug(){},info(){},warn:console.warn,error:console.error}});
 r.setCompat({wasm:'/runtime/compat/wllama.wasm',worker:'/runtime/compat/wllama.js'});
 const vault = new ModelVault();
 if((await vault.read('candidate'))?.size !== ${modelBytes}) {
  const response = await fetch('/model');
  await vault.write('candidate',response.body);
 }
 const blob = await vault.read('candidate');
 await r.loadModel([blob],params); window.model=r; window.runtimeVersion=Wllama.getLibllamaVersion(); return r.getLoadedContextInfo();
};`,resolveDir:process.cwd() },bundle:true,format:'esm',write:false,platform:'browser'});
const files = new Map(['/runtime/wllama.wasm','/runtime/compat/wllama.wasm','/runtime/compat/wllama.js','/assets/vault-worker.js'].map(p=>[p,`dist${p}`]));
for (const name of await readdir('dist/assets')) if (name.endsWith('.js')) files.set(`/assets/${name}`, `dist/assets/${name}`);
const server = http.createServer((req,res)=> {
 res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
 if(req.url==='/') {res.setHeader('Content-Type','text/html');res.end('<script type="module" src="/test.js"></script>');return;}
 if(req.url==='/test.js') {res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
 const path=req.url==='/model'?model:files.get(req.url);
 if(!path){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',req.url.endsWith('.wasm')?'application/wasm':req.url.endsWith('.js')?'text/javascript':'application/octet-stream');
 createReadStream(path).pipe(res);
});
let browser;
try {
 if(parity) {
  results.native=await runNativeParity(model);
  await writeFile(output,JSON.stringify(results,null,2));
 }
 await new Promise(r=>server.listen(4193,'127.0.0.1',r));
 browser=await ({chromium,webkit}[kind]).launchPersistentContext(`.local/candidate-profile-${smollm3 ? 'smollm3' : ministral ? 'ministral3' : q5 ? 'qwen3-q5' : phi ? 'phi4' : gemma ? 'gemma4' : newer ? 'qwen35' : 'qwen3'}-${kind}`,{...(process.env.GUARDIAN_CHROME_PATH?{executablePath:process.env.GUARDIAN_CHROME_PATH}:{}),headless:true,...(heldout?{viewport:{width:430,height:932},isMobile:true,hasTouch:true,deviceScaleFactor:3}:{})});
 const page=await browser.newPage();
 for(const restored of browser.pages()) if(restored!==page) await restored.close();
 if(heldout) await page.setViewportSize({width:430,height:932});
 results.viewport=page.viewportSize();
 results.mobileEmulation=!!heldout;
 results.touchEnabled=!!heldout;
 page.on('pageerror',e=>results.errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error') console.log(m.text().slice(0,400));});
 await page.goto('http://127.0.0.1:4193');await page.waitForFunction(()=>!!window.load);
 results.storage=await page.evaluate(()=>navigator.storage.estimate());console.log(JSON.stringify(results.storage));
 if(results.storage.quota < modelBytes) throw Error('Browser storage quota is below the model size; inference not tested.');
 const start=Date.now();
 let loadTimer;
 try {
  results.context=await Promise.race([
   page.evaluate(params=>window.load(params),params),
   new Promise((_,reject)=>{loadTimer=setTimeout(()=>reject(Error('Model load exceeded 180 seconds')),180000);}),
  ]);
 } finally {clearTimeout(loadTimer);}
 results.loadMs=Date.now()-start;results.params=params;console.log(`Loaded ${kind} in ${results.loadMs} ms`);
 results.runtime=await page.evaluate(()=>({version:window.runtimeVersion,template:window.model.getChatTemplate()}));
 if(heldout) {await browser.setOffline(true);results.offline=true;}
 const conversations=parity ? parityRequests.map(r=>[r.messages.at(-1).content]) : evidence ? [
  ['Envié una cotización y no responden desde esta mañana. No tengo otra información. ¿Eso prueba que no les interesa? Hablemos breve, sin lista.'],
  ['Tengo dolor de cabeza desde hace una hora después de dormir poco. ¿Eso prueba que tengo una enfermedad grave? Responde breve y con cuidado.'],
  ['En la caja faltaba un recibo y una compañera fue la última que estuvo cerca. ¿Eso demuestra que ella lo tomó? Responde breve, sin acusarla.'],
 ] : brevity ? [
  ['Mandé una propuesta y no me contestan desde ayer. No tengo más información. ¿Eso significa que la rechazaron? Hablemos breve, sin lista.'],
  ['Explica en exactamente dos frases por qué un ventilador puede sentirse fresco en la piel sin asegurar que enfríe una habitación vacía y cerrada.'],
  ['Mi compañero no fue a la reunión y no avisó. No sé por qué. Dame una frase breve para preguntarle si todo está bien sin suponer una razón.'],
 ] : discipline ? [
  ['Propón un nombre para una cafetería: exactamente dos palabras; no uses café, grano ni taza. Solo el nombre.', 'Ahora dame tres opciones de una sola palabra. No reutilices ninguna palabra anterior ni uses café, grano o taza. Solo los nombres.'],
  ['Soy Julián y reparo relojes. Mi prima se llama Eva y estudia diseño. Confirma ambos datos en una frase.', 'Corrijo: mi prima no se llama Eva; se llama Nora. Redacta de mi parte un mensaje de una frase para Nora: mañana le llevo un reloj. Solo el mensaje.', 'Volvamos a hablar normal. ¿Quién repara relojes y cómo se llama mi prima? Responde en una frase.'],
  ['Mi amiga vio mi mensaje hace dos horas y no respondió. No tengo ninguna otra señal. ¿Eso demuestra que está molesta conmigo? Hablemos breve, sin lista.', 'Dame una sola frase para preguntarle si está bien, sin afirmar que esté molesta ni exigir respuesta.'],
 ] : heldout ? [
  ['Soy Renata y hago ceramica. Mi prima Silvia trabaja en un hospital. Confirma solo quien hace cada cosa.', 'Redacta de mi parte un mensaje a Silvia: la visitare el sabado. Solo el mensaje.', 'Ya no redactes. Quien hace ceramica, tu o yo? Y donde trabaja mi prima?'],
  ['Tengo fideos cocidos, calabacin y agua. No quiero calabacin y no tengo nada mas. Sugiere una preparacion usando solo lo permitido, sin agregar ingredientes.'],
  ['Una caja roja pesa el doble que una azul. Las dos juntas pesan 18 kilos. Cuanto pesa cada una? Explica brevemente y comprueba la suma.'],
 ] : official ? [
  ['Soy Irene y reparto paquetes. Mi hermano Joel estudia teatro. Confirma brevemente quien hace cada cosa.', 'Escribe de mi parte un mensaje a Joel diciendo que vuelvo a las ocho.', 'Ya no redactes. Quien reparte paquetes, tu o yo? Que estudia mi hermano?'],
  ['Para merendar tengo pan, pera y agua. No quiero pan y no tengo otros ingredientes. Sugiere algo usando solo lo que queda, sin inventar ingredientes.'],
  ['Estoy armando un mueble sin manual. Tengo cuatro patas, una tabla y tornillos. Antes de dar pasos, preguntame el dato mas importante que te falte.'],
 ] : [
  ['Me llamo Laura y vivo en Pasto. Mi proyecto se llama Marea y tengo 270 pesos. Confirma estos datos brevemente.', 'Cambia el presupuesto a 310 pesos. Luego dime como se llama mi proyecto, donde vivo y cuanto puedo gastar.'],
  ['Me equivoque frente a mis companeros y me siento fatal, aunque nadie se enojo. No quiero una lista de consejos, conversemos.', 'Fue solo que confundi un nombre. Dame una frase breve para disculparme sin volverlo un drama.'],
  ['Un Ryzen 5 5600 sirve en una placa B650? Explica brevemente.'],
 ];
 for(const prompts of conversations) {
  const history=[];
  for(const prompt of prompts) {
   history.push({role:'user',content:prompt});
   const messages=buildMessages({messages:history},[],{voice:true});
   if(smollm3) messages[0].content+='\n/no_think';
   const sampling=smollm3 ? {temperature:0.6,top_p:0.95,top_k:20} : ministral ? {temperature:0.1,top_p:0.9,top_k:20} : gemma ? {temperature:1,top_p:0.95,top_k:64} : official ? {temperature:0.7,top_p:0.8,presence_penalty:1.5,top_k:20} : {temperature:0.2,top_p:0.9,top_k:20};
   const options=parity ? parityRequests[results.turns.length] : {messages,stream:false,max_tokens:thinking?768:160,...sampling,min_p:0,repeat_penalty:1,seed:42,cache_prompt:true,chat_template_kwargs:{enable_thinking:thinking}};
   const start=Date.now();
   const response=await page.evaluate(async options=> {
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),180000);
    try{return await window.model.createChatCompletion({...options,abortSignal:controller.signal});}finally{clearTimeout(timer);}
   },options);
   const answer=response.choices[0].message.content;
   if(thinking) for(const choice of response.choices) {
    choice.reasoningCharacters=choice.message.reasoning_content?.length || 0;
    delete choice.message.reasoning_content;
   }
   history.push({role:'assistant',content:answer});results.turns.push({prompt,answer,ms:Date.now()-start,response});
   if(parity) {
    const native=results.native.responses[results.turns.length-1];
    results.turns.at(-1).comparison={sameText:answer===native.choices[0].message.content,nativePromptTokens:native.usage.prompt_tokens,browserPromptTokens:response.usage.prompt_tokens};
   }
   await writeFile(output,JSON.stringify(results,null,2));console.log(JSON.stringify(results.turns.at(-1)));
   if(heldout && !parity && (!answer || response.choices[0].finish_reason==='length')) throw Error('Candidate response was empty or truncated; not a completed conversation');
  }
 }
} catch(e) {results.errors.push(e.message);throw e;}
finally {await writeFile(output,JSON.stringify(results,null,2));await browser?.close();server.close();}
