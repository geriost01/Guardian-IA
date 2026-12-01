import http from 'node:http';
import { createReadStream } from 'node:fs';
import { build } from 'esbuild';

const bundle = await build({ entryPoints:['scripts/manual-engine-client.js'], bundle:true, format:'esm', platform:'browser', write:false });
const files = new Map(['/runtime/wllama.wasm','/runtime/compat/wllama.wasm','/runtime/compat/wllama.js'].map(url => [url, `dist${url}`]));
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guardián - diagnóstico local</title>
<style>body{font:16px system-ui;margin:24px auto;max-width:850px;padding:0 16px;color:#17221b;background:#fafafa}label{display:block;margin:12px 0}button,input,select,textarea{font:inherit;max-width:100%;box-sizing:border-box}button{padding:8px;margin:4px}textarea{width:100%;min-height:90px}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px}#conversation p{white-space:pre-wrap;border-bottom:1px solid #ccc;padding:12px 0}h1{font-size:24px;letter-spacing:0}</style>
<h1>Guardián: diagnóstico local</h1><label>Pesos GGUF <input id="file" type="file" accept=".gguf"></label><label>Motor <select id="backend"><option value="cpu">CPU</option><option value="gpu">GPU</option></select></label><button id="load">Cargar modelo</button><button id="reset">Nueva prueba</button><p id="status" role="status">Sin modelo</p><div id="conversation" aria-live="polite"></div><form id="form"><label>Mensaje<textarea id="prompt"></textarea></label><button id="send">Enviar</button><button id="stop" type="button">Detener</button></form><details><summary>Registro de diagnóstico</summary><pre id="diagnostics"></pre></details><script type="module" src="/client.js"></script></html>`;
const server = http.createServer((req,res) => {
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
  res.setHeader('Cache-Control','no-store');
  if (req.url === '/') { res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(html); return; }
  if (req.url === '/client.js') { res.setHeader('Content-Type','text/javascript'); res.end(bundle.outputFiles[0].contents); return; }
  const file = files.get(req.url);
  if (!file) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});
server.listen(4198,'127.0.0.1',() => console.log('Diagnostic panel: http://127.0.0.1:4198'));
