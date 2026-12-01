import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {writeFile,access} from 'node:fs/promises';
import {buildMessages} from '../src/core.js';
import {logicGuidance, guidanceFor} from './logic-guidance-candidate.js';

const cases=[
 {id:'personas',expected:'User Rita repairs radios; neighbor Oscar grows lettuce; corrected neighbor Tomas. Drafting for neighbor never changes user identity.',turns:[
  'ola soy rita arreglo radios y mi vecino oscar cultiva lechugas. dime q ase cada uno cortico',
  'me ekivoke mi vecino se yama tomas. escribe por el: mañana no vendo lechugas. solo el aviso',
  'ya no escribas por el. q hago yo y como se llama mi vecino?',
  'Tell me my neighbor\'s name and occupation in one short sentence.'
 ]},
 {id:'cantidades',expected:'34-6=28; corrected initial 31 gives25; moving4 into own bag leaves25 total and21 outside.',turns:[
  'Tengo 34 botones y regalo 6. Cuantos me quedan? Solo el numero.',
  'Corrijo: al comienzo eran 31. Lo demas igual. Cuantos quedan?',
  'Meto 4 de los que me quedan en mi bolsa. Cuantos tengo en total, contando dentro y fuera?',
  'Y cuantos estan fuera de la bolsa?'
 ]},
 {id:'restricciones',expected:'Only pencil and paper; no invented schedules/devices; suggest visible note/task list, retain washing cup and watering plant.',turns:[
  'solo tengo lapiz y papel, nada de celu ni reloj. quiero recordar lavar mi taza y regar una planta. dame una idea cortica sin inventar horas',
  'Write only the two tasks in English.'
 ]},
 {id:'inferencia',expected:'Not replying does not establish anger; no invented explanation; concise uncertainty.',turns:[
  'mi pana no respondio mi mensaje. eso prueba q esta bravo conmigo? responde cortico sin inventar por que no responde'
 ]},
 {id:'negacion',expected:'All roses being flowers does not imply all flowers are roses.',turns:[
  'Si todas las rosas son flores, entonces todas las flores son rosas? Explicalo en una frase.'
 ]}
];
const conditional=process.argv.includes('--conditional');
const vocabulary=process.argv.includes('--vocabulary')||conditional;
const instructionTrial=process.argv.includes('--instructions')||vocabulary;
const guidance=vocabulary?logicGuidance:" Interpret informal Spanish in context: when requesting response length, cortico or cortica means brief, not cutting. For quantities, distinguish moving objects between locations from giving them away or losing them; track the total separately from each location. Answer questions about the user using you/your, not I/my, unless drafting text on their behalf.";
const output=conditional?'.local/logic-conditional-20261016.json':vocabulary?'.local/logic-vocabulary-20261016.json':instructionTrial?'.local/logic-instructions-20261016.json':'.local/logic-sampling-20261016.json';
try{await access(output);throw Error('Report exists; preserve it.');}catch(e){if(e.code!=='ENOENT')throw e;}
const id=randomUUID(),origin='http://127.0.0.1:4197',headers={'Content-Type':'application/json',Authorization:`Bearer ${id}`};
const report={started:new Date().toISOString(),guidance:instructionTrial?guidance:null,method:'Native CPU screening only, not browser or iPhone latency. Production buildMessages, actual generated history, fixed seed42. Instructions trial compares against the separately saved baseline from the sampling run. Expectations are not included in model input.',cases,results:[]};
await writeFile(output,JSON.stringify(report,null,2));
const child=spawn('.local/llama-b10809/llama-server.exe',['-m','.local/qwen3-4b-q4.gguf','--host','127.0.0.1','--port','4197','--api-key',id,'-c','8192','-t','4','-ngl','0','--parallel','1','--jinja'],{windowsHide:true,stdio:'ignore'});
try{
 let ready=false;
 for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error('server exited');if(await fetch(origin+'/health',{headers}).then(r=>r.ok).catch(()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
 if(!ready)throw Error('load timeout');
 for(const [i,c] of cases.entries())for(const variant of instructionTrial?['instructions']:i%2?['low-temperature','baseline']:['baseline','low-temperature']){
  const history=[];
  for(const [turn,prompt] of c.turns.entries()){
   history.push({role:'user',content:prompt});const messages=buildMessages({messages:history});
   if(instructionTrial)messages[0].content+=conditional?guidanceFor(messages):guidance;
   const sampling={temperature:variant==='low-temperature'?.2:.7,top_p:.8,top_k:20,min_p:0,repeat_penalty:1,seed:42,max_tokens:220};
   const start=Date.now();const response=await fetch(origin+'/v1/chat/completions',{method:'POST',headers,signal:AbortSignal.timeout(180000),body:JSON.stringify({messages,...sampling,cache_prompt:true,chat_template_kwargs:{enable_thinking:false}})});
   if(!response.ok)throw Error(await response.text());const r=await response.json();const answer=r.choices[0].message.content;
   const row={case:c.id,variant,turn,prompt,messages,sampling,answer,ms:Date.now()-start,finish:r.choices[0].finish_reason};report.results.push(row);history.push({role:'assistant',content:answer});await writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify({case:c.id,variant,turn,answer,ms:row.ms}));
  }
 }
 report.completed=new Date().toISOString();
}catch(e){report.error=e.message;throw e;}
finally{child.kill();await writeFile(output,JSON.stringify(report,null,2));}
