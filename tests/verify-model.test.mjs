import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { MODEL_HASH_MISMATCH, verifyModel, verifyModelWithRetry } from '../src/verify-model.js';
import { BlobVault } from '../src/blob-vault.js';

const bytes = Buffer.from('A complete model split into small persistent blocks');
const model = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
async function* blocks(data = bytes) { for (let i = 0; i < data.length; i += 7) yield data.subarray(i, i + 7); }

test('model verification hashes exact ordered blocks without assembling the model', async () => {
  const progress = [];
  await verifyModel(blocks(), model, { onProgress: n => progress.push(n) });
  assert.equal(progress.at(-1), bytes.length);
  await assert.rejects(verifyModel(blocks(bytes.subarray(1)), model), /incompleta/);
  await assert.rejects(verifyModel(blocks(Buffer.concat([bytes, bytes])), model), /supera/);
  await assert.rejects(verifyModel(blocks(Buffer.alloc(bytes.length)), model), /verificación/);
});

test('a transient hash mismatch is rechecked locally using a fresh block stream', async () => {
  let reads = 0, retries = 0;
  await verifyModelWithRetry(async () => {
    reads++;
    return blocks(reads === 1 ? Buffer.alloc(bytes.length) : bytes);
  }, model, { onRetry: () => retries++ });
  assert.deepEqual({ reads, retries }, { reads: 2, retries: 1 });
});

test('a persistent hash mismatch is rejected after one local retry', async () => {
  let reads = 0, retries = 0;
  await assert.rejects(verifyModelWithRetry(async () => {
    reads++;
    return blocks(Buffer.alloc(bytes.length));
  }, model, { onRetry: () => retries++ }), { code: MODEL_HASH_MISMATCH });
  assert.deepEqual({ reads, retries }, { reads: 2, retries: 1 });
});

test('verification cancellation preserves the stored blocks and stops before completing', async () => {
  const controller = new AbortController();
  let reads = 0;
  async function* source() { for (const byte of bytes) { reads++; yield new Uint8Array([byte]); } }
  await assert.rejects(verifyModel(source(), model, { signal: controller.signal, onProgress: () => controller.abort() }), { name: 'AbortError' });
  assert(reads < bytes.length);
});

test('vault streams each block and rejects missing data rather than marking it installed', async () => {
  const vault = new BlobVault();
  const data = [bytes.subarray(0, 20), bytes.subarray(20)];
  vault.get = async (store, key) => store === 'files' ? { complete: true, count: 2, size: bytes.length } : data[key[1]];
  await verifyModel(vault.blocks('model'), model);
  data[1] = null;
  await assert.rejects(verifyModel(vault.blocks('model'), model), /Falta un bloque/);
});
