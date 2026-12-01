import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recoverResponses, responseCheckpoint } from '../src/response-recovery.js';
import { buildMessages } from '../src/core.js';

test('interrupted streams keep their exact text and original authorship', () => {
  const messages = [{ role: 'user', content: 'Dos opciones.' }, { role: 'assistant', content: 'Primera: Bruma. Segunda: Nacar.', pending: true }];
  const before = structuredClone(messages);
  const recovered = recoverResponses(messages);
  assert.equal(recovered[1].content, messages[1].content);
  assert.equal(recovered[1].stopped, true);
  assert(!('pending' in recovered[1]));
  assert.deepEqual(messages, before);
  assert.deepEqual(recoverResponses(recovered), recovered);
  const prompt = buildMessages({ messages: [...recovered, { role: 'user', content: 'La segunda.' }] });
  assert.match(prompt.at(-2).content, /Respuesta parcial/);
  assert(prompt.at(-2).content.endsWith(messages[1].content));
});

test('unanswered requests get a retryable interruption, not an invented answer', () => {
  for (const pending of [[], [{ role: 'assistant', content: '', pending: true }]]) {
    const recovered = recoverResponses([{ role: 'user', content: 'Mi pregunta.' }, ...pending]);
    assert.equal(recovered.length, 2);
    assert.equal(recovered[1].stopped, true);
    assert.deepEqual(buildMessages({ messages: recovered }).slice(1), [{ role: 'user', content: 'Mi pregunta.' }]);
  }
  assert.deepEqual(recoverResponses([]), []);
});

test('checkpoints are throttled, immutable and ordered before final persistence', async () => {
  let time = 0, release;
  const written = [];
  const gate = new Promise(resolve => { release = resolve; });
  const checkpoint = responseCheckpoint(async snapshot => {
    await gate;
    written.push(snapshot.messages[0].content);
  }, { now: () => time });
  const thread = { messages: [{ content: 'Primera' }] };
  checkpoint.capture(thread);
  thread.messages[0].content = 'No guardar todavia';
  time = 100;
  checkpoint.capture(thread);
  time = 1500;
  thread.messages[0].content = 'Segunda';
  checkpoint.capture(thread);
  thread.messages[0].content = 'Final';
  release();
  await checkpoint.flush();
  written.push(thread.messages[0].content);
  assert.deepEqual(written, ['Primera', 'Segunda', 'Final']);
});

test('a failed checkpoint does not prevent later persistence', async () => {
  let time = 0, calls = 0, failures = 0;
  const checkpoint = responseCheckpoint(async () => {
    if (++calls === 1) throw Error('quota');
  }, { now: () => time, onError: () => { failures++; } });
  checkpoint.capture({ messages: [] });
  time = 2000;
  checkpoint.capture({ messages: [] });
  await checkpoint.flush();
  assert.equal(calls, 2);
  assert.equal(failures, 1);
});

test('slow storage coalesces hundreds of obsolete snapshots without losing the latest text', async () => {
  let release, time = 0, active = 0, maxActive = 0;
  const written = [];
  const gate = new Promise(resolve => { release = resolve; });
  const checkpoint = responseCheckpoint(async snapshot => {
    maxActive = Math.max(maxActive, ++active);
    if (!written.length) await gate;
    written.push(snapshot.content);
    active--;
  }, { now: () => time });
  const thread = { content: '0' };
  checkpoint.capture(thread);
  for (let i = 1; i <= 500; i++) {
    time += 1500;
    thread.content = String(i);
    checkpoint.capture(thread);
  }
  thread.content = 'not captured';
  release();
  await checkpoint.flush();
  assert.deepEqual(written, ['0', '500']);
  assert.equal(maxActive, 1);
  time += 1500;
  checkpoint.capture({ content: 'after flush' });
  await checkpoint.flush();
  assert.equal(written.at(-1), 'after flush');
});

test('suspension can save within the throttle interval and failed writes cannot strand flush', async () => {
  const written = [];
  const checkpoint = responseCheckpoint(snapshot => {
    written.push(snapshot.content);
    if (snapshot.content === 'first') throw Error('quota');
  }, { now: () => 0, onError: () => { throw Error('observer'); } });
  checkpoint.capture({ content: 'first' });
  checkpoint.capture({ content: 'throttled' });
  checkpoint.capture({ content: 'last visible text' }, { force: true });
  await checkpoint.flush();
  assert.deepEqual(written, ['first', 'last visible text']);
});
