import http from 'node:http';
import { createReadStream } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';
import { wllamaCompatPatch } from './wllama-compat-patch.mjs';

const roots = { current: 'node_modules', candidate: '.local/runtime381/node_modules' };
const port = Number(process.env.PORT || 4217);
const files = new Map();
const bundles = new Map();
for (const [name, root] of Object.entries(roots)) {
  const entry = `${root}/@wllama/wllama/esm/index.js`;
  const result = await build({ entryPoints: [entry], bundle: true, format: 'esm', platform: 'browser', write: false, plugins: process.env.PATCH_POINTERS && name === 'current' ? [wllamaCompatPatch] : [] });
  bundles.set(`/${name}.js`, result.outputFiles[0].contents);
  files.set(`/${name}/wllama.wasm`, `${root}/@wllama/wllama/esm/wasm/wllama.wasm`);
  files.set(`/${name}/compat/wllama.wasm`, `${root}/@wllama/wllama-compat/wasm/wllama.wasm`);
  files.set(`/${name}/compat/wllama.js`, `${root}/@wllama/wllama-compat/wasm/wllama.js`);
}
const client = await build({ entryPoints: [process.env.CLIENT_ENTRY || 'scripts/runtime-comparison-client.js'], bundle: true, format: 'esm', platform: 'browser', write: false });
files.set('/runtime/model-headers.bin', 'model-layout/headers.bin');
bundles.set('/client.js', client.outputFiles[0].contents);
const hash = createHash('sha256');
for await (const bytes of createReadStream('.local/qwen3-4b-q4.gguf')) hash.update(bytes);
const metadata = { modelSHA256: hash.digest('hex'), runtimes: {} };
for (const [name, root] of Object.entries(roots)) {
  metadata.runtimes[name] = {
    version: JSON.parse(await readFile(`${root}/@wllama/wllama/package.json`)).version,
    wasmSHA256: createHash('sha256').update(await readFile(files.get(`/${name}/wllama.wasm`))).digest('hex'),
  };
}
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Guardian: motores</title>
<style>body{font:16px system-ui;max-width:900px;margin:24px auto;padding:16px;color:#18221d;background:#fafafa}button,input{font:inherit;margin:12px 0;max-width:100%}table{border-collapse:collapse;width:100%}td,th{padding:10px;border-bottom:1px solid #ccc;text-align:left;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}h1{font-size:24px}</style>
<h1>Guardian: motores</h1><label>Modelo GGUF <input id="file" type="file" accept=".gguf"></label><div><button id="start">Comparar</button><button id="stop" disabled>Detener</button></div><p id="status" role="status">Listo</p><table><thead><tr><th>Motor</th><th>Carga</th><th>Contexto</th><th>Respuesta</th></tr></thead><tbody id="rows"></tbody></table><details><summary>Registro</summary><pre id="report"></pre></details><script type="module" src="/client.js"></script></html>`;
const server = http.createServer(async (req, res) => {
  if (req.headers.host !== `127.0.0.1:${port}`) { res.writeHead(403).end(); return; }
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'POST' && req.url === '/report') {
    if (req.headers.origin !== `http://127.0.0.1:${port}`) { res.writeHead(403).end(); return; }
    let text = '';
    for await (const data of req) { text += data; if (text.length > 1000000) { res.writeHead(413).end(); return; } }
    try {
      const report = JSON.parse(text);
      await writeFile(`.local/runtime-comparison-${report.id.replace(/[^a-zA-Z0-9-]/g, '')}.json`, JSON.stringify({ ...report, metadata }, null, 2));
      res.end('saved');
    } catch { res.writeHead(400).end(); }
    return;
  }
  if (req.method !== 'GET') { res.writeHead(405).end(); return; }
  if (req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return; }
  if (bundles.has(req.url)) { res.setHeader('Content-Type', 'text/javascript'); res.end(bundles.get(req.url)); return; }
  const file = files.get(req.url);
  if (!file) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
  createReadStream(file).on('error', () => res.destroy()).pipe(res);
});
server.listen(port, '127.0.0.1', () => console.log(`Runtime comparison: http://127.0.0.1:${port}`));
