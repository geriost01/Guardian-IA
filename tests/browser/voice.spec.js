import {test,expect} from '@playwright/test';
import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const bundle=await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'voice-controls-fixture',setup(builder){
    builder.onLoad({filter:/[\\/]src[\\/]main\.js$/},async()=>({resolveDir:resolve('src'),contents:await readFile('src/main.js','utf8')+`
window.callFixture={voice,prepare(){engine.modelId=MODELS[0].id;voiceInstalled=true;},
hold(){engine.answer=async(thread,index,options)=>{
  window.callOptions=options;options.onProgress({processed:1,total:2});
  return new Promise(resolve=>window.finishCallAnswer=resolve);
};},fail(){engine.answer=async()=>{throw Error('Fallo simulado del motor');};}};
`}));
  },
}]});

test.beforeEach(async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only');}});
    window.stoppedTracks=0;window.spoken=[];
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({getTracks:()=>[{stop(){window.stoppedTracks++;}}]})}});
    window.AudioContext=class{
      async resume(){} async close(){}
      createAnalyser(){return {fftSize:1024,getFloatTimeDomainData:b=>b.fill(0.1)};}
      createMediaStreamSource(){return {connect(){}};}
      async decodeAudioData(){return {duration:0.1};}
    };
    window.OfflineAudioContext=class{
      createBufferSource(){return {connect(){},start(){}};}
      async startRendering(){return {getChannelData:()=>new Float32Array(1600)};}
    };
    window.MediaRecorder=class{
      constructor(){this.state='inactive';this.mimeType='audio/webm';}
      start(){this.state='recording';}
      stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(['synthetic audio'])});this.onstop?.();});}
    };
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};
    Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices:()=>[{lang:'es-CO',localService:true}],speak:u=>{window.spoken.push(u.text);queueMicrotask(()=>u.onend?.());}}});
  });
  await page.route('**/assets/main.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  // Only recognition is simulated. The call UI, VoiceSession and exact calculation are real.
  await page.route('**/assets/speech-worker.js',route=>route.fulfill({contentType:'text/javascript',headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},body:`self.onmessage=()=>self.postMessage({type:'transcript',text:'2 + 3'});`}));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(()=>window.callFixture.prepare());
});

test('call controls record, transcribe, answer, speak and hang up without opening a real microphone',async({page})=>{
  await page.locator('#call').click();
  await expect(page.locator('#call-dialog')).toBeVisible();
  for(let turn=0;turn<2;turn++){
    await page.locator('#call-mic').click();
    await expect(page.locator('#call-state')).toHaveText('Te escucho');
    await page.waitForFunction(()=>window.callFixture.voice.heardSpeech);
    await page.locator('#call-mic').click();
    await expect(page.locator('#call-text')).toHaveText('2 + 3 = 5');
    await expect(page.locator('#call-state')).toHaveText('Listo para escucharte');
    await expect(page.locator('.assistant .message-body')).toHaveCount(turn+1);
  }
  await page.locator('#call-mic').click();
  await expect(page.locator('#call-state')).toHaveText('Te escucho');
  await page.locator('#hangup').click();
  await expect(page.locator('#call-dialog')).not.toBeVisible();
  expect(await page.evaluate(()=>({recording:window.callFixture.voice.recording,worker:window.callFixture.voice.worker,spoken:window.spoken,stopped:window.stoppedTracks}))).toEqual({recording:false,worker:null,spoken:['2 + 3 = 5','2 + 3 = 5'],stopped:3});
});

test('a pending voice answer shows progress and can be interrupted without speaking late output',async({page})=>{
  await page.evaluate(()=>window.callFixture.hold());
  await page.locator('#call').click();
  await page.evaluate(()=>{void window.callFixture.voice.onText('Describe como funciona un ventilador');});
  await expect(page.locator('#call-state')).toContainText('Leyendo contexto');
  await expect(page.locator('#call-mic')).toBeEnabled();
  await expect(page.locator('#call-mic')).toContainText('Interrumpir');
  await page.evaluate(()=>window.callOptions.onToken('Un ventilador mueve el aire'));
  await expect(page.locator('#call-text')).toHaveText('Un ventilador mueve el aire');
  await page.locator('#call-mic').click();
  await expect(page.locator('#call-state')).toHaveText('Interrumpiendo respuesta…');
  await expect(page.locator('#call-mic')).toBeDisabled();
  expect(await page.evaluate(()=>window.callOptions.signal.aborted)).toBe(true);
  await page.evaluate(()=>{
    window.callOptions.onToken('Salida tardia incorrecta');
    window.finishCallAnswer({content:'Salida tardia incorrecta',mode:'model'});
  });
  await expect(page.locator('#send')).toBeVisible();
  await expect(page.locator('#call-state')).toHaveText('Te escucho');
  expect(await page.evaluate(()=>window.spoken)).toEqual([]);
  await expect(page.locator('#call-text')).not.toContainText('Salida tardia');
  await page.locator('#hangup').click();
});

test('hanging up during cancellation never opens a late microphone',async({page})=>{
  await page.evaluate(()=>window.callFixture.hold());
  await page.locator('#call').click();
  await page.evaluate(()=>{void window.callFixture.voice.onText('Una pregunta');});
  await expect(page.locator('#call-mic')).toContainText('Interrumpir');
  await page.locator('#call-mic').click();
  await expect(page.locator('#call-state')).toHaveText('Interrumpiendo respuesta…');
  await page.locator('#hangup').click();
  await page.evaluate(()=>window.finishCallAnswer({content:'Respuesta atrasada',mode:'model'}));
  await expect(page.locator('#send')).toBeVisible();
  await expect(page.locator('#call-dialog')).not.toBeVisible();
  expect(await page.evaluate(()=>({recording:window.callFixture.voice.recording,spoken:window.spoken}))).toEqual({recording:false,spoken:[]});
});

test('a failed voice answer exposes the error and leaves the microphone usable',async({page})=>{
  await page.evaluate(()=>window.callFixture.fail());
  await page.locator('#call').click();
  await page.evaluate(()=>window.callFixture.voice.onText('Tengo una duda'));
  await expect(page.locator('#call-state')).toContainText('Puedes volver a hablar');
  await expect(page.locator('#call-mic')).toBeEnabled();
  await expect(page.locator('#call-text')).toContainText('Fallo simulado');
  expect(await page.evaluate(()=>window.spoken)).toEqual([]);
  await page.locator('#hangup').click();
});
