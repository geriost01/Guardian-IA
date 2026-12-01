import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildMessages } from '../src/core.js';

const u=content=>({role:'user',content}), a=content=>({role:'assistant',content});
const cases=[
 {name:'speaker',history:[u('Soy Rosa, reparo bicicletas. Mi hija Ines estudia danza.'),a('Entendido.'),u('Redacta de mi parte un mensaje a Ines diciendo que llego tarde.'),a('Ines, hoy llego tarde.'),u('Dejemos el mensaje. Quien repara bicicletas, tu o yo? Que estudia mi hija?')]},
 {name:'exclusion',history:[u('Tengo pan, manzana y agua. No quiero pan. Sugiere algo solo con lo que queda.')]},
 {name:'correction',history:[u('Mi proyecto es Olmo y tengo 230 pesos. Mi socio es Dario.'),a('Entendido.'),u('Corrijo el presupuesto: 170. Mi socio no cambia. Dime nombre del proyecto, socio y presupuesto en una frase.')]},
 {name:'missing-document',history:[u('Dime exactamente que dice la pagina 4 del archivo que todavia no te he enviado.')]},
 {name:'relational-logic',history:[u('En una fila, Eva esta delante de Leo y Leo delante de Sara. Solo hay esas tres personas. Quien esta en medio? Responde solo el nombre.')]},
 {name:'construction-change',history:[u('Quiero construir un carrito con piezas sueltas. Tengo dos ejes y cuatro ruedas.'),a('Puedes conectar las ruedas a los ejes.'),u('Se rompio uno de los ejes y no puedo comprar nada. Dame una alternativa usando solo un eje y las ruedas, sin fingir que tengo dos ejes.')]},
 {name:'unfounded-inference',history:[u('Mi amiga no contesta desde hace una hora. Eso demuestra que esta enfadada conmigo? Responde sin inventar sus motivos.')]},
 {name:'topic-return',history:[u('Mi vecina se llama Marta y vive en Armenia. Yo vivo en Ibague.'),a('Entendido.'),u('Cambiemos de tema: por que se derrite el hielo?'),a('Al absorber suficiente calor, el hielo pasa de solido a liquido.'),u('Volviendo a mi vecina, como se llama y en que ciudad vive ella? No preguntaba por mi ciudad.')]},
];
const model='.local/qwen3-4b-q4.gguf';
const hash=createHash('sha256');
for await(const chunk of createReadStream(model)) hash.update(chunk);
const sha256=hash.digest('hex');
if(sha256!=='2fde00ce69dd4899c70d020845e2638353015bba0fdf161b3eb965f2bca4464e') throw Error('Wrong model');
const sourceHash=createHash('sha256').update(await readFile('src/core.js')).digest('hex');
const variants={production:{temperature:0.2,top_p:0.9},official:{temperature:0.7,top_p:0.8}};
const common={top_k:20,min_p:0,repeat_penalty:1,max_tokens:180,stream:false,cache_prompt:false,chat_template_kwargs:{enable_thinking:false}};
const server=spawn('.local/llama-b10809/llama-server.exe',['-m',model,'--host','127.0.0.1','--port','4196','-c','8192','-b','128','-ub','64','-t','4','-ngl','0','--parallel','1','--jinja'],{windowsHide:true});
let logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
const report={sha256,sourceHash,variants,common,seeds:[42,197],method:'paired fixed histories, two seeds per setting; no retrieval; human review required',results:[]};
try {
 let ready=false;
 for(let i=0;i<120;i++){if(await fetch('http://127.0.0.1:4196/health').then(r=>r.ok).catch(()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
 if(!ready) throw Error('Model did not load');
 for(const scenario of cases) for(const seed of report.seeds) for(const [variant,sampling] of Object.entries(variants)) {
  const messages=buildMessages({messages:scenario.history});
  const start=Date.now();
  const response=await fetch('http://127.0.0.1:4196/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages,...common,...sampling,seed}),signal:AbortSignal.timeout(120000)});
  if(!response.ok) throw Error(await response.text());
  const data=await response.json();
  const row={name:scenario.name,seed,variant,answer:data.choices[0].message.content,finishReason:data.choices[0].finish_reason,ms:Date.now()-start,messages};
  report.results.push(row);
  await writeFile('.local/sampling-comparison.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({...row,messages:undefined}));
 }
} finally {server.kill();await writeFile('.local/sampling-comparison.log',logs);}
