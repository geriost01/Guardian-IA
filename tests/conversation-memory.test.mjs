import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, utf8Size } from '../src/core.js';

function longThread(early) {
  const messages = [{role:'user',content:'Hola'},{role:'assistant',content:'Hola.'},...early];
  for(let i=0;i<12;i++) messages.push(
    {role:'user',content:`Tema ${i}: `+'Quiero leer sobre diferentes paisajes y estaciones del año. '.repeat(4)},
    {role:'assistant',content:'Podemos conversar sobre montañas, bosques y ciudades. '.repeat(12)});
  messages.push({role:'user',content:'Propón una merienda para mañana.'});
  return {messages};
}

for(const fact of ['Soy alérgica al kiwi.','Soy alérgico al kiwi.','No soy alérgico al kiwi.',
  'Tengo alergia al kiwi.','me yamo Salomé.','me ekivoke: el presupuesto es 70, no 90.',
  'My name is Salome.',"I'm allergic to kiwi.",'I am allergic to kiwi.',
  "I'm not allergic to kiwi.",'I am no longer allergic to kiwi.','I can’t use that material.',
  'I prefer short replies.','My budget is 70.','Correction: the budget is 70, not 90.']) {
  test(`long dialogue preserves the exact user cue: ${fact}`,()=>{
    const input=longThread([{role:'user',content:fact},{role:'assistant',content:'Entendido.'}]);
    const result=buildMessages(input);
    assert(result.some(m=>m.role==='user' && m.content.includes(fact)));
    assert(!result[0].content.includes(fact),'personal excerpts are not system instructions');
    assert(result.reduce((n,m)=>n+utf8Size(m.content)+64,0)<=6500);
    assert.equal(result.at(-1).content,input.messages.at(-1).content);
  });
}

test('old corrections preserve order and assistant claims never become user memory',()=>{
  const input=longThread([
    {role:'user',content:'Mi presupuesto es 90.'},{role:'assistant',content:'Soy alérgico al kiwi.'},
    {role:'user',content:'me ekivoke: mi presupuesto es 70, no 90.'},{role:'assistant',content:'Entendido.'},
  ]);
  const result=buildMessages(input), text=JSON.stringify(result);
  assert(text.includes('Mi presupuesto es 90.'));
  assert(text.includes('me ekivoke: mi presupuesto es 70, no 90.'));
  assert(text.indexOf('Mi presupuesto es 90.')<text.indexOf('me ekivoke:'));
  assert(!text.includes('Soy alérgico al kiwi.'));
});
