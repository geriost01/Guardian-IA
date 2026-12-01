import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { build } from 'esbuild';

// Loopback-only fault injection: real UI, downloader and hash verification; no AI weights.
const port=4199, size=12*1024*1024, bytes=Buffer.alloc(size,42), requests=[];
const url=`http://127.0.0.1:${port}/fixture-model.bin`;
const sha256=createHash('sha256').update(bytes).digest('hex');
const bundle=await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'local-download-fixture',setup(builder){
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/},async()=>({resolveDir:resolve('src'),contents:await readFile('src/engine.js','utf8')+`
Object.assign(MODELS[0],${JSON.stringify({url,bytes:size,sha256,name:'Prueba de descarga',subtitle:'Archivo sintético, sin IA',description:'Prueba local de pausa, recarga y reanudación.'})});
LocalEngine.prototype.activateModel=async function(){throw Error('Prueba completada: archivo verificado. No es un modelo de IA.');};`}));
  },
}]});
const root=resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.mjs':'text/javascript'};
http.createServer(async(req,res)=>{
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy','require-corp');
  res.setHeader('Cache-Control','no-store');
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/fixture-state.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify({size,sha256,requests}));return;}
  if(path==='/fixture-model.bin'){
    const range=req.headers.range, start=Number(range?.match(/^bytes=(\d+)-$/)?.[1]||0);
    if(start>=size){res.writeHead(416).end();return;}
    const event={range:range||null,start,sent:0,closed:false};requests.push(event);
    res.setHeader('Content-Type','application/octet-stream');
    if(range){res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${size-1}/${size}`);}
    let offset=start;
    const timer=setInterval(()=>{
      if(!range && offset>=4*1024*1024)return;
      const end=Math.min(offset+1024*1024,size);
      res.write(bytes.subarray(offset,end));event.sent+=end-offset;offset=end;
      if(offset===size){clearInterval(timer);res.end();}
    },400);
    res.on('close',()=>{clearInterval(timer);event.closed=true;});
    return;
  }
  if(path==='/assets/main.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);return;}
  const target=resolve(root,'.'+(path==='/'?'/index.html':path));
  if(!target.startsWith(root+sep)){res.writeHead(403).end();return;}
  try{const content=await readFile(target);res.setHeader('Content-Type',mime[extname(target)]||'application/octet-stream');res.end(content);}
  catch{res.writeHead(404).end();}
}).listen(port,'127.0.0.1',()=>console.log(`Download fault lab: http://127.0.0.1:${port}/`));
