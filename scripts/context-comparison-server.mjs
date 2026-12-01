import http from 'node:http';
import { createReadStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { wllamaCompatPatch } from './wllama-compat-patch.mjs';
const port=Number(process.argv[2]||4222);
const bundle=await build({entryPoints:['scripts/context-comparison-client.js'],bundle:true,format:'esm',platform:'browser',write:false,plugins:[wllamaCompatPatch]});
const files=new Map(['/runtime/wllama.wasm','/runtime/compat/wllama.wasm','/runtime/compat/wllama.js'].map(url=>[url,'dist'+url]));
const html=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guardián · conversaciones reales</title><style>body{font:16px system-ui;max-width:900px;margin:24px auto;padding:20px;background:#fafafa;color:#192b25}button,input,textarea,select{font:inherit;margin:8px;padding:8px}textarea{width:90%;min-height:80px}p,pre{white-space:pre-wrap;overflow-wrap:anywhere}#conversation p{border-bottom:1px solid #ddd;padding:12px}pre{font-size:12px}</style><h1>Guardián · conversaciones reales</h1><p>Evaluación local: respuestas generadas por el modelo en este Chrome. No utiliza respuestas guardadas.</p><label>Modelo<select id="model"><option value="qwen3">Guardián actual · Qwen3 4B</option><option value="qwen35">Candidato · Qwen3.5 4B</option></select></label><label>Fragmentos GGUF<input id="file" type="file" multiple accept=".gguf"></label><button id="load">Cargar modelo</button><button id="run" disabled>Comparar contexto</button><button id="reset">Nueva conversación</button><button id="stop" disabled>Detener</button><p role="status" id="status">Sin modelo</p><div id="conversation"></div><form id="form"><label>Mensaje<textarea id="prompt"></textarea></label><button id="send">Enviar</button></form><details><summary>Registro de prueba</summary><pre id="report"></pre></details><script type="module" src="/client.js"></script></html>`;
const servedHtml=html.replace('</select>','<option value="lfm26">Candidato · LFM2.5 2.6B</option></select>');
http.createServer(async(req,res)=>{
  if(req.headers.host!==`127.0.0.1:${port}`){res.writeHead(403).end();return;}
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');res.setHeader('Cache-Control','no-store');
  if(req.method==='POST'&&req.url==='/report'){
    if(req.headers.origin!==`http://127.0.0.1:${port}`){res.writeHead(403).end();return;}
    let body='';for await(const part of req){body+=part;if(body.length>2000000){res.writeHead(413).end();return;}}
    try{const r=JSON.parse(body);if(!/^[a-f0-9-]{36}$/.test(r.id))throw Error('id');await writeFile('.local/context-comparison-'+r.id+'.json',JSON.stringify(r,null,2));res.end('saved');}catch{res.writeHead(400).end();}return;
  }
  if(req.method!=='GET'){res.writeHead(405).end();return;}
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(servedHtml);return;}
  if(req.url==='/client.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
  const file=files.get(req.url);if(!file){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',file.endsWith('.wasm')?'application/wasm':'text/javascript');createReadStream(file).pipe(res);
}).listen(port,'127.0.0.1',()=>console.log('Quality round 2: http://127.0.0.1:'+port));

