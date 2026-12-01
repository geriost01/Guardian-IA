import { test } from 'node:test';
import assert from 'node:assert/strict';

test('math workers reuse completed requests, isolate overlap and retire on cancel, failure or idle', async t => {
  t.mock.timers.enable({ apis:['setTimeout'] });
  const instances=[];
  const previousWorker=globalThis.Worker, previousDocument=globalThis.document;
  globalThis.document={baseURI:'https://guardian.test/'};
  globalThis.Worker=class {
    constructor(){instances.push(this);this.terminated=false;}
    postMessage(request){this.request=request;}
    terminate(){this.terminated=true;}
    reply(value){this.onmessage?.({data:value});}
  };
  try {
    const {calculateExtended}=await import('../src/math-client.js');
    assert.equal(await calculateExtended('hola'),null);
    const first=calculateExtended('resuelve 2*x+4=10');
    assert.equal(instances.length,1);
    instances[0].reply('x = 3'); assert.equal(await first,'x = 3');
    const second=calculateExtended('resuelve 3*x=12');
    assert.equal(instances.length,1);
    const overlap=calculateExtended('resuelve 4*x=20');
    assert.equal(instances.length,2);
    instances[1].reply('x = 5'); instances[0].reply('x = 4');
    assert.equal(await second,'x = 4'); assert.equal(await overlap,'x = 5');
    assert(instances[0].terminated);
    const controller=new AbortController();
    const cancelled=calculateExtended('resuelve 5*x=30',controller.signal);
    const late=instances[1].onmessage;
    controller.abort(); await assert.rejects(cancelled,{name:'AbortError'});
    assert(instances[1].terminated);
    const next=calculateExtended('resuelve 6*x=42');
    late({data:'old'}); instances[2].reply('x = 7');
    assert.equal(await next,'x = 7');
    t.mock.timers.tick(60000); assert(instances[2].terminated);
    const timeout=calculateExtended('resuelve 7*x=56');
    t.mock.timers.tick(8000); assert.match(await timeout,/tiempo/); assert(instances[3].terminated);
    const failed=calculateExtended('resuelve 8*x=72');
    instances[4].onerror(); assert.equal(await failed,null); assert(instances[4].terminated);
  } finally {
    globalThis.Worker=previousWorker;globalThis.document=previousDocument;
  }
});
