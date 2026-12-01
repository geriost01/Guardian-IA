import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Use the browser entry resolution used by production; inference itself is a test double.
const bundle = await build({ entryPoints: ['src/engine.js'], bundle: true, write: false, platform: 'browser', format: 'esm' });
const { LocalEngine } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const thread = { messages: [{ role: 'user', content: 'Hablemos del taller.' }] };
const index = { search: () => [] };
const drain = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };

test('a forced stop unlocks the engine and the next turn reactivates its saved model', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const engine = new LocalEngine(), controller = new AbortController();
  let exits = 0, activations = 0;
  engine.modelId = 'installed-model';
  engine.runtime = {
    isModelLoaded: () => true,
    createChatCompletion: () => new Promise(() => {}),
    async exit() { exits++; },
  };
  const result = engine.answer(thread, index, { signal: controller.signal });
  const rejected = assert.rejects(result, { name: 'AbortError' });
  await drain();
  controller.abort();
  t.mock.timers.tick(1500);
  await rejected;
  assert.equal(exits, 1);
  assert.equal(engine.generating, false);
  assert.equal(engine.needsReload, true);
  assert.equal(engine.modelId, 'installed-model');
  // Reading the download catalog can construct an unloaded runtime before retry.
  engine.runtime = { isModelLoaded: () => false };
  engine.activate = async id => {
    assert.equal(id, 'installed-model'); activations++;
    engine.needsReload = false;
    engine.runtime = {
      isModelLoaded: () => true,
      async *createChatCompletion() { yield { choices: [{ delta: { content: 'Respuesta nueva.' }, finish_reason: 'stop' }] }; },
    };
  };
  const answer = await engine.answer(thread, index);
  assert.equal(answer.content, 'Respuesta nueva.');
  assert(Number.isFinite(answer.firstTokenMilliseconds));
  assert(answer.firstTokenMilliseconds <= answer.milliseconds);
  assert.equal(activations, 1);
  assert.equal(engine.generating, false);
});

test('leaving the page releases model RAM but preserves the saved model for automatic reload on the next turn', async () => {
  const engine = new LocalEngine();
  let exits = 0, activations = 0;
  engine.modelId = 'installed-model';
  engine.status = 'ready';
  engine.runtime = { isModelLoaded: () => true, async exit() { exits++; } };
  assert.equal(await engine.releaseForNavigation(), true);
  assert.equal(exits, 1);
  assert.equal(engine.runtime, null);
  assert.equal(engine.modelId, 'installed-model');
  assert.equal(engine.needsReload, true);
  engine.activate = async id => {
    assert.equal(id, 'installed-model');
    activations++;
    engine.needsReload = false;
    engine.runtime = {
      isModelLoaded: () => true,
      async *createChatCompletion() { yield { choices: [{ delta: { content: 'Lista.' }, finish_reason: 'stop' }] }; },
    };
  };
  const answer = await engine.answer(thread, index);
  assert.equal(answer.content, 'Lista.');
  assert.equal(activations, 1);
});

test('pagehide cleanup skips an active generation and tolerates a failed runtime exit', async () => {
  const engine = new LocalEngine();
  engine.modelId = 'installed-model';
  engine.generating = true;
  engine.runtime = { async exit() { throw Error('worker already closed'); } };
  assert.equal(await engine.releaseForNavigation(), false);
  assert(engine.runtime);
  engine.generating = false;
  assert.equal(await engine.releaseForNavigation(), true);
  assert.equal(engine.runtime, null);
  assert.equal(engine.needsReload, true);
});

test('a request cannot race with an existing model load', async () => {
  const engine = new LocalEngine();
  engine.loading = Promise.resolve();
  await assert.rejects(engine.answer(thread, index), /operación en curso/);
});

test('automatic activation recovery records its final failure stage', async () => {
  const engine = new LocalEngine();
  let recorded;
  engine.activateModelWithWakeLock = async () => {
    engine.activationStartedAt = 123;
    engine.activationDiagnostic = { stage: 'loading-cpu', backend: 'cpu', outcome: 'running' };
    throw Error('runtime failed');
  };
  engine.recordActivationFailure = async (id, error) => {
    recorded = { id, message: error.message, stage: engine.activationDiagnostic.stage };
    engine.activationStartedAt = null;
  };
  await assert.rejects(engine.activateModel('installed-model'), /runtime failed/);
  assert.deepEqual(recorded, { id: 'installed-model', message: 'runtime failed', stage: 'loading-cpu' });
});

test('an activation failure uses the local library instead of failing the chat turn', async () => {
  const engine = new LocalEngine();
  engine.activationError = 'El modelo no está activo.';
  const answer = await engine.answer(thread, index);
  assert.equal(answer.mode, 'unavailable');
  assert.match(answer.content, /modelo de conversación aún no está activo/i);
  assert.equal(engine.activationError, 'El modelo no está activo.');
});

test('explicit brevity bounds generation while detailed requests keep the normal budget', async () => {
  const engine = new LocalEngine();
  const requests = [];
  engine.modelId = 'installed-model';
  engine.backend = 'cpu';
  engine.runtime = {
    isModelLoaded: () => true,
    async *createChatCompletion(options) {
      requests.push(options);
      yield { choices: [{ delta: { content: 'Respuesta.' }, finish_reason: 'stop' }] };
    },
  };
  await engine.answer({ messages: [{ role: 'user', content: 'kien vende arepas? responde cortico' }] }, index);
  await engine.answer({ messages: [{ role: 'user', content: 'Explica paso a paso cómo funciona.' }] }, index);
  assert.deepEqual(requests.map(request => request.max_tokens), [80, 700]);
});
