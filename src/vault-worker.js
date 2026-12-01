import { writeAll } from './write-all.js';
import { BlobVault } from './blob-vault.js';
import { verifyModel } from './verify-model.js';
let handle;
let offset = 0;
self.onmessage = async ({ data }) => {
  let stage = 'almacenamiento';
  try {
    if (data.type === 'materialize') {
      stage = 'lectura de bloques';
      const vault = new BlobVault();
      const stored = await vault.get('files', data.key);
      if (!stored?.complete || !stored.revision || stored.diskRevision) throw Error('El archivo no puede prepararse desde sus bloques.');
      stage = 'directorio local';
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('guardian-models-v2', { create: true });
      const file = await dir.getFileHandle(data.key, { create: true });
      stage = 'archivo local';
      handle = await file.createSyncAccessHandle(); handle.truncate(0); offset = 0;
      const copy = async function* () {
        for await (const block of vault.blocks(data.key)) {
          offset = writeAll(handle, block, offset);
          yield block;
        }
      };
      stage = 'copia y verificación';
      await verifyModel(copy(), { bytes: stored.size, sha256: stored.revision }, {
        onProgress: loaded => self.postMessage({ progress: { loaded, total: stored.size } }),
      });
      handle.flush(); handle.close(); handle = null;
      // Publish the verified disk copy and release old blocks in one commit.
      stage = 'confirmación local';
      const db = await vault.db();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(['files', 'chunks'], 'readwrite', { durability: 'strict' });
        tx.objectStore('files').put({ ...stored, diskRevision: stored.revision }, data.key);
        tx.objectStore('chunks').delete(IDBKeyRange.bound([data.key, 0], [data.key, Number.MAX_SAFE_INTEGER]));
        tx.oncomplete = resolve;
        tx.onerror = tx.onabort = () => reject(tx.error || Error('No se pudo confirmar el archivo local.'));
      });
      vault.resetConnection();
    } else if (data.type === 'open') {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('guardian-models-v2', { create: true });
      const file = await dir.getFileHandle(data.key, { create: true });
      handle = await file.createSyncAccessHandle(); handle.truncate(0); offset = 0;
    } else if (data.type === 'write') {
      const bytes = new Uint8Array(data.bytes);
      offset = writeAll(handle, bytes, offset);
    } else if (data.type === 'close') { handle.flush(); handle.close(); handle = null; }
    self.postMessage({ ok: true });
  } catch (error) {
    try { handle?.close(); } catch {}
    handle = null;
    self.postMessage({ error: error.name === 'UnknownError' ? `${stage}: ${error.message}` : error.message, name: error.name,
      unavailable: data.type === 'materialize' && ['directorio local', 'archivo local'].includes(stage) });
  }
};
