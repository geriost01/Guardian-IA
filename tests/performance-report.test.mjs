import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responseMetrics, responseTimingText } from '../src/performance-report.js';

test('visible timing distinguishes first text, completion and interrupted responses', () => {
  const message = {role:'assistant',mode:'model',milliseconds:72000,firstTokenMilliseconds:60000};
  const text = responseTimingText([{messages:[message]}]);
  assert.match(text,/Primera palabra: 60,0 s/);
  assert.match(text,/Respuesta completa: 72,0 s/);
  assert.match(responseTimingText([{messages:[{...message,stopped:true}]}]),/Hasta detenerla/);
  assert.match(responseTimingText([{messages:[{...message,truncated:true}]}]),/Hasta el límite de respuesta/);
});

test('visible timing does not invent a first-token time for older conversations', () => {
  assert.match(responseTimingText([]),/Todavía no hay tiempos/);
  assert.match(responseTimingText([{messages:[{role:'assistant',mode:'model',milliseconds:500}]}]),/Primera palabra: sin medición/);
});

test('performance export includes only bounded metrics, without chat or attachment data', () => {
  const threads = [{ id:'secret-id', messages:[
    {role:'user',content:'secret question'},
    {role:'assistant',mode:'model',content:'secret reply',attachments:[{text:'secret document'}],at:2,milliseconds:900,firstTokenMilliseconds:500,backend:'cpu',timings:{prompt_ms:480,predicted_ms:400,private:'secret'}},
    {role:'assistant',mode:'calculation',milliseconds:1,at:3},
  ]}];
  const before=JSON.stringify(threads), result=responseMetrics(threads);
  assert.deepEqual(result,[{milliseconds:900,firstTokenMilliseconds:500,selectedBackend:'cpu',truncated:false,stopped:false,timings:{cache_n:null,prompt_n:null,prompt_ms:480,predicted_n:null,predicted_ms:400}}]);
  assert(!JSON.stringify(result).includes('secret'));
  assert.equal(JSON.stringify(threads),before);
});

test('old or malformed metrics cannot crash export or imply measurements that were not taken',()=>{
  assert.deepEqual(responseMetrics(null),[]);
  assert.deepEqual(responseMetrics([null,{}, {messages:[null,{mode:'model',role:'assistant',milliseconds:NaN}]}]),[]);
  const data=[{messages:Array.from({length:20},(_,at)=>({role:'assistant',mode:'model',at,milliseconds:at,firstTokenMilliseconds:-1,backend:'untrusted',timings:{prompt_ms:Infinity},truncated:at===19}))}];
  const result=responseMetrics(data);
  assert.equal(result.length,12);
  assert.equal(result[0].milliseconds,19);
  assert.equal(result[0].truncated,true);
  assert.equal(result[0].firstTokenMilliseconds,null);
  assert.equal(result[0].selectedBackend,null);
  assert.equal(result[0].timings.prompt_ms,null);
  assert.deepEqual(responseMetrics(data,-1),result);
  assert.deepEqual(responseMetrics(data,0),[]);
});
