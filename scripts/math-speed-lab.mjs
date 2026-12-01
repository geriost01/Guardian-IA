import http from 'node:http';
import { build } from 'esbuild';
const bundle=await build({entryPoints:['src/math-client.js'],bundle:true,format:'esm',write:false});
const workerBundle=await build({entryPoints:['src/math-worker.js'],bundle:true,format:'esm',write:false});
const worker=workerBundle.outputFiles[0].contents;
const html=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guardián: velocidad matemática</title><style>body{font:16px system-ui;max-width:850px;margin:24px auto;padding:16px}button{padding:12px}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>Motor matemático local</h1><button id="run">Comparar tiempos y respuestas</button><pre id="result">Sin ejecutar</pre><script type="module">
import {calculateExtended} from '/client.js';
const queries=['resuelve 2*x+4=10','resuelve 3*x-9=0','resuelve x^2-9=0','resuelve 7*x+14=35','resuelve 4*x-8=12','resuelve x^2-16=0'];
const old=input=>new Promise((resolve,reject)=>{const w=new Worker('/assets/math-worker.js',{type:'module'});w.onmessage=e=>{w.terminate();resolve(e.data);};w.onerror=e=>{w.terminate();reject(Error(e.message));};w.postMessage({operation:'solve',expression:input.replace(/^resuelve /,'')});});
const button=document.querySelector('#run'),output=document.querySelector('#result');
button.onclick=async()=>{button.disabled=true;const results=[];try{for(let i=0;i<queries.length;i++){for(const name of i%2?['candidate','control']:['control','candidate']){const start=performance.now();const content=await(name==='candidate'?calculateExtended(queries[i]):old(queries[i]));results.push({name,prompt:queries[i],ms:Math.round(performance.now()-start),content});output.textContent=JSON.stringify(results,null,2);}}button.textContent='Comparación terminada';}catch(e){output.textContent=e.stack;}finally{button.disabled=false;}};
</script></html>`;
http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type',req.url==='/'?'text/html; charset=utf-8':'text/javascript');res.end(req.url==='/client.js'?bundle.outputFiles[0].contents:req.url==='/assets/math-worker.js'?worker:html);}).listen(4201,'127.0.0.1',()=>console.log('Math comparison http://127.0.0.1:4201/'));
