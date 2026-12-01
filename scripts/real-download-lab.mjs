import http from 'node:http';
import { build } from 'esbuild';

// Isolated origin: exercise the real remote model without touching installed user data.
const bundle = await build({stdin:{resolveDir:process.cwd(),contents:`
import { downloadResumable } from './src/resumable-download.js';
import { BlobVault } from './src/blob-vault.js';
import { MODELS } from './src/catalog.js';
const vault=new BlobVault(), model=MODELS[0], key='real-remote-resume-test';
const output=document.querySelector('pre'), button=document.querySelector('button');
let events=[];
async function show(status) {
  const file=await vault.get('files',key);
  output.textContent=JSON.stringify({status,saved:file?.size||0,blocks:file?.count||0,complete:file?.complete||false,events},null,2);
}
button.onclick=async()=>{
  button.disabled=true; events=[];
  const controller=new AbortController(), start=(await vault.get('files',key))?.size||0;
  try { await downloadResumable(model,key,{vault,signal:controller.signal,
    fetcher:async(url,options)=>{
      const response=await fetch(url,options);
      events.push({requested:options.headers.Range||'from start',status:response.status,range:response.headers.get('content-range')});
      return response;
    },
    onProgress:(saved)=>{show('Downloading');if(saved>=start+8*1024*1024)controller.abort();},
  }); } catch(error) {events.push({end:error.name,message:error.message});}
  await show('Paused; reload or close/reopen this page, then continue');button.disabled=false;
};
await show('Stored bytes recovered from IndexedDB');
`},bundle:true,format:'esm',platform:'browser',write:false});
http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  if(req.url==='/test.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>Guardián - descarga real</title><style>body{font:16px system-ui;margin:20px}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{padding:12px}</style><h1>Prueba de descarga real</h1><p>Modelo real de Hugging Face. Pausa automática cada 8 MiB. No modifica tu instalación de Guardián.</p><button>Descargar / continuar 8 MiB</button><pre></pre><script type="module" src="/test.js"></script>');
}).listen(4197,'127.0.0.1',()=>console.log('http://127.0.0.1:4197/'));
