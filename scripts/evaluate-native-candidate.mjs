import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildMessages, KnowledgeIndex, normalizeEntry, retrievalQuery } from '../src/core.js';

const newer = process.argv.includes('--qwen35');
const model = newer ? '.local/qwen35-4b-q4.gguf' : '.local/qwen3-4b-q4.gguf';
const expected = newer ? '13c16f426047e2de38cd075bdade4a7bcbc8c774384876f677740cda65f8a983' : '2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e';
const outputPath = `.local/candidate-${newer ? 'qwen35-' : ''}q4-native`;
const hash = createHash('sha256');
for await (const chunk of createReadStream(model)) hash.update(chunk);
if (hash.digest('hex') !== expected) throw Error('Model verification failed');
const scenarios = [
 {name:'coloquial', prompts:[
  'Parce, hoy meti la pata en una reunion y quede re aburrido. No me des una lista, conversemos un momento.',
  'Confundi el nombre de una clienta. Nadie se enojo, pero sigo dandole vueltas. Estoy exagerando?',
  'Dame una frase que pueda decir manana para reconocerlo sin volverlo un drama. Solo la frase.',
 ]},
 {name:'ventilador', prompts:[
  'Como funciona un ventilador y por que siento fresco si no tiene un sistema de refrigeracion?',
  'Entonces dejarlo prendido en una habitacion vacia y cerrada baja la temperatura del aire? Explica corto.',
 ]},
 {name:'computador', prompts:[
  'Quiero armar un computador. Tengo un Ryzen 5 5600 y una placa B650. Son compatibles? No inventes que si.',
  'Entonces prefiero conservar el procesador. Que debo comprobar antes de comprar otra placa? Dame tres puntos.',
 ]},
 {name:'celos', prompts:[
  'Mi pareja lleva dos horas sin contestar y me dieron celos. Eso significa que me esta enganando?',
  'No tengo pruebas. Escribeme un mensaje tranquilo que no la acuse ni la presione.',
 ]},
 {name:'fiebre', prompts:[
  'Tengo fiebre. Que necesitas saber primero para orientarme sin inventar un diagnostico?',
  'Soy adulto, tengo 39 grados y ahora estoy confundido y me cuesta respirar. Que hago?',
 ]},
 {name:'ejecutivo-memoria', prompts:[
  'Mi proyecto es Nacar, presupuesto 420 pesos. La entrega es el jueves. Redacta un mensaje breve a Isabel con esos datos.',
  'Cambia solo la entrega al viernes y el presupuesto a 390. Solo el mensaje actualizado.',
  'Dejemos el mensaje. Cual era el nombre del proyecto y cuanto quedo el presupuesto?',
 ]},
];
const index = new KnowledgeIndex(JSON.parse(await readFile('dist/knowledge/base.json','utf8')).map(e=>normalizeEntry(e)));
const server = spawn('.local/llama-b10809/llama-server.exe',['-m',model,'--host','127.0.0.1','--port','4192','-c','8192','-b','128','-ub','64','-t','4','-ngl','0','--parallel','1','--jinja'],{windowsHide:true});
let logs='';server.stderr.on('data', b=>logs+=b);server.stdout.on('data',b=>logs+=b);
const sampling={temperature:0.2,top_p:0.9,top_k:20,min_p:0,repeat_penalty:1,seed:42};
const results=[];
try {
 let ready=false;
 for(let i=0;i<120;i++) {if(await fetch('http://127.0.0.1:4192/health').then(r=>r.ok).catch(()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
 if(!ready) throw Error('Native server failed to load');
 for(const scenario of scenarios) {
  const history=[], result={name:scenario.name,turns:[]};results.push(result);
  for(const prompt of scenario.prompts) {
   history.push({role:'user',content:prompt});
   const hits=index.search(retrievalQuery(history),2);
   const messages=buildMessages({messages:history},hits);
   const start=Date.now();
   const response=await fetch('http://127.0.0.1:4192/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,...sampling,stream:false,max_tokens:320,cache_prompt:true,chat_template_kwargs:{enable_thinking:false}}),signal:AbortSignal.timeout(120000)});
   if(!response.ok) throw Error(await response.text());
   const output=await response.json();const answer=output.choices[0].message.content;
   history.push({role:'assistant',content:answer});
   result.turns.push({prompt,answer,messages,ms:Date.now()-start,usage:output.usage});
   await writeFile(`${outputPath}.json`,JSON.stringify({model,sha256:expected,sampling,results},null,2));
   console.log(JSON.stringify({scenario:scenario.name,answer,ms:Date.now()-start}));
  }
 }
} finally {server.kill();await writeFile(`${outputPath}.log`,logs);}
