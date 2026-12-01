import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

export const MODEL_HASH_MISMATCH = 'MODEL_HASH_MISMATCH';

export async function verifyModel(blocks, model, { signal, onProgress = () => {} } = {}) {
  const hash = sha256.create();
  let size = 0, lastYield = performance.now();
  for await (const block of blocks) {
    signal?.throwIfAborted();
    size += block.byteLength;
    if (size > model.bytes) throw Error('El archivo guardado supera el tamaño esperado.');
    hash.update(block);
    onProgress(size);
    if (performance.now() - lastYield > 40) {
      await new Promise(resolve => setTimeout(resolve, 0));
      lastYield = performance.now();
    }
  }
  signal?.throwIfAborted();
  if (size !== model.bytes) throw Error('La descarga está incompleta. El progreso guardado se conserva.');
  if (bytesToHex(hash.digest()) !== model.sha256) throw Object.assign(Error('La verificación del modelo falló. Vuelve a descargarlo.'), { code: MODEL_HASH_MISMATCH });
}

export async function verifyModelWithRetry(blocksFactory, model, { onRetry = () => {}, ...options } = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const blocks = await blocksFactory();
    try {
      await verifyModel(blocks, model, options);
      return;
    } catch (error) {
      if (error.code !== MODEL_HASH_MISMATCH || attempt > 0) throw error;
      onRetry(error);
    }
  }
}
