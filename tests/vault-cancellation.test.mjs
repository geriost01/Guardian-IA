import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ModelVault } from '../src/vault.js';

test('cancelling disk preparation rejects promptly and terminates its worker', async t => {
  const previousWorker = globalThis.Worker, previousDocument = globalThis.document;
  let worker;
  globalThis.document = { baseURI: 'https://guardian.test/' };
  globalThis.Worker = class {
    constructor() { worker = this; }
    postMessage() {}
    terminate() { this.terminated = true; }
  };
  t.after(() => {
    if (previousWorker === undefined) delete globalThis.Worker; else globalThis.Worker = previousWorker;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
  });
  const vault = new ModelVault();
  const operation = vault.materialize('saved-model');
  const rejected = assert.rejects(operation, { name: 'AbortError' });
  vault.cancelPreparation(new DOMException('Interrupted', 'AbortError'));
  await rejected;
  assert.equal(worker.terminated, true);
  assert.equal(vault.cancelPreparation, null);
});
