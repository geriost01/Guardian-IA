import {test} from 'node:test';
import assert from 'node:assert/strict';
import {VoiceSession} from '../src/voice.js';

function globals(values) {
  const old=Object.fromEntries(Object.keys(values).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  for(const [key,value] of Object.entries(values)) Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  return ()=>{for(const key of Object.keys(values)) {if(old[key])Object.defineProperty(globalThis,key,old[key]);else delete globalThis[key];}};
}
const session=()=>new VoiceSession({onState(){},onText(){},onLevel(){}});

test('double tap opens one permission request and hanging up stops a late microphone stream',async()=>{
  let resolve,requests=0,stopped=0;
  const restore=globals({navigator:{mediaDevices:{getUserMedia:()=>{requests++;return new Promise(r=>resolve=r);}}}});
  try {
    const voice=session(),first=voice.start(); await voice.start();
    assert.equal(requests,1); await voice.close();
    resolve({getTracks:()=>[{stop(){stopped++;}}]}); await first;
    assert.equal(stopped,1);assert.equal(voice.recording,false);assert.equal(voice.starting,null);
  }finally{restore();}
});

test('audio preparation failures release microphone and allow another attempt',async()=>{
  let stopped=0,closed=0;
  const restore=globals({navigator:{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped++;}}]})}},AudioContext:class{
    async resume(){throw Error('audio unavailable');} async close(){closed++;}
  }});
  try {
    const voice=session();
    await assert.rejects(voice.start(),/audio unavailable/);
    await assert.rejects(voice.start(),/audio unavailable/);
    assert.equal(stopped,2);assert.equal(closed,2);assert.equal(voice.recording,false);
  }finally{restore();}
});

test('voice timeout and close release the worker and ignore late messages',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const workers=[];
  const restore=globals({navigator:{onLine:false},document:{baseURI:'https://guardian.test/'},Worker:class{
    constructor(){workers.push(this);}postMessage(data){this.sent=data;}terminate(){this.terminated=true;}
  }});
  try{
    const voice=session();
    const first=voice.workerRequest({type:'transcribe'}),late=workers[0].onmessage;
    t.mock.timers.tick(180000);await assert.rejects(first,/tiempo/);
    assert.equal(workers[0].terminated,true);assert.equal(voice.pending,null);
    const second=voice.workerRequest({type:'transcribe'});
    late({data:{type:'transcript',text:'obsolete'}});
    assert(voice.pending);assert.equal(workers[1].sent.offline,true);
    await voice.close();await assert.rejects(second,{name:'AbortError'});
    assert.equal(workers[1].terminated,true);assert.equal(voice.worker,null);
  }finally{restore();}
});

test('missing speech synthesis leaves the reply readable instead of throwing',()=>{
  const restore=globals({speechSynthesis:undefined});
  try{const states=[];const voice=new VoiceSession({onState:(state,text)=>states.push([state,text])});voice.speak('Hola');assert.match(states[0][1],/chat/);}finally{restore();}
});
