import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile,access} from 'node:fs/promises';
const output='.local/logic-review-20261016.json';
try{await access(output);throw Error('Preserve existing report.');}catch(e){if(e.code!=='ENOENT')throw e;}
const original=JSON.parse(await readFile('.local/logic-sampling-20261016.json','utf8'));
const chosen=original.results.filter(r=>r.variant==='baseline'&&((r.case==='personas'&&[0,3].includes(r.turn))||(r.case==='cantidades'&&[2,3].includes(r.turn))||r.case==='restricciones'&&r.turn===0||r.case==='inferencia'));
const instruction="Review your draft against the original user's question and messages. Check who each fact belongs to, the latest corrections, quantities in each location and in total, and stated constraints. Do not assume the draft is correct or invent facts to justify it. Return only the corrected final answer, in the language and format requested by the original question; do not discuss this review.";
const report={method:'Native exploratory second-pass review of six saved baseline failures. Original histories and draft retained. No expected answers supplied. Not a live two-pass conversation or iPhone timing.',instruction,results:[]};
const id=randomUUID(),origin='http://127.0.0.1:4198',headers={'Content-Type':'application/json',Authorization:`Bearer ${id}`};
const child=spawn('.local/llama-b10809/llama-server.exe',['-m','.local/qwen3-4b-q4.gguf','--host','127.0.0.1','--port','4198','--api-key',id,'-c','8192','-t','4','-ngl','0','--parallel','1','--jinja'],{windowsHide:true,stdio:'ignore'});
try{
 let ready=false;for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error('server exited');if(await fetch(origin+'/health',{headers}).then(r=>r.ok).catch(()=>false)){ready=true;break;}await new Promise(r=>setTimeout(r,500));}if(!ready)throw Error('load timeout');
 for(const row of chosen){const messages=[...row.messages,{role:'assistant',content:row.answer},{role:'user',content:instruction}];const start=Date.now();const response=await fetch(origin+'/v1/chat/completions',{method:'POST',headers,signal:AbortSignal.timeout(180000),body:JSON.stringify({messages,...row.sampling,cache_prompt:true})});if(!response.ok)throw Error(await response.text());const r=await response.json();const result={case:row.case,turn:row.turn,question:row.prompt,draft:row.answer,answer:r.choices[0].message.content,finish:r.choices[0].finish_reason,ms:Date.now()-start};report.results.push(result);console.log(JSON.stringify(result));await writeFile(output,JSON.stringify(report,null,2));}
 report.completed=new Date().toISOString();
}catch(e){report.error=e.message;throw e;}finally{child.kill();await writeFile(output,JSON.stringify(report,null,2));}
