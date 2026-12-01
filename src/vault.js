// Explicit origin-private storage avoids experimental cross-origin storage and extra network probes.
import { BlobVault } from './blob-vault.js';
export class ModelVault {
  constructor() { this.fallback = new BlobVault(); this.fallbackOnly = !navigator.storage?.getDirectory; }
  isSupported() { return !!globalThis.indexedDB || !!navigator.storage?.getDirectory; }
  async directory() { return (await navigator.storage.getDirectory()).getDirectoryHandle('guardian-models-v2', { create: true }); }
  async read(key) {
    if (!key || /[/\\]/.test(key)) return null;
    const stored = await this.fallback.get('files', key);
    if (stored?.complete && stored.revision && !this.fallbackOnly) {
      try {
        if (!stored.diskRevision) await this.materialize(key);
        const file = await (await (await this.directory()).getFileHandle(key)).getFile();
        if (file.size !== stored.size) throw Error('El archivo local no tiene el tamaño esperado. La descarga se conserva.');
        return file;
      } catch (error) {
        if (!error.unavailable || stored.diskRevision) throw error;
        // Some WebKit contexts expose OPFS but refuse access. Preserve the
        // original block store and keep the existing bounded-Blob fallback.
        this.fallbackOnly = true;
      }
    }
    const fallback = await this.fallback.read(key).catch(() => null);
    if (fallback) return fallback;
    if (!this.fallbackOnly) try { return await (await (await this.directory()).getFileHandle(key)).getFile(); } catch (e) { if (e.name !== 'NotFoundError') this.fallbackOnly = true; }
    return null;
  }
  async materialize(key) {
    const worker = new Worker(new URL('assets/vault-worker.js', document.baseURI), { type: 'module' });
    try {
      await new Promise((resolve, reject) => {
        let timer;
        const fail = () => reject(Error('El almacenamiento dejó de preparar el modelo. Los bloques guardados se conservan.'));
        const heartbeat = () => { clearTimeout(timer); timer = setTimeout(fail, 30000); };
        const finish = error => { clearTimeout(timer); error ? reject(error) : resolve(); };
        this.cancelPreparation = reason => finish(reason || new DOMException('Preparación cancelada.', 'AbortError'));
        worker.onmessage = ({ data }) => {
          if (data.progress) { heartbeat(); this.onProgress?.(data.progress); return; }
          finish(data.error ? Object.assign(Error(data.error), { name: data.name || 'Error', unavailable: data.unavailable }) : null);
        };
        worker.onerror = e => finish(Error(e.message || 'No se pudo preparar el archivo local.'));
        heartbeat(); worker.postMessage({ type: 'materialize', key });
      });
    } finally { this.cancelPreparation = null; worker.terminate(); }
  }
  async getSize(key) {
    if (!key || /[/\\]/.test(key)) return -1;
    const stored = await this.fallback.get('files', key).catch(() => null);
    // Once OPFS has been committed, IndexedDB keeps only the manifest. Do not
    // mistake that small record for a still-present 2.5 GB model if Safari has
    // evicted the OPFS file or revoked access to it.
    if (stored?.diskRevision) {
      if (this.fallbackOnly) return -1;
      try {
        const file = await (await (await this.directory()).getFileHandle(key)).getFile();
        return file.size === stored.size ? file.size : -1;
      } catch (error) {
        // Only a confirmed missing-file result should trigger a destructive
        // repair download. A temporary storage error must leave the model intact.
        return error?.name === 'NotFoundError' ? -1 : stored.size;
      }
    }
    const fallback = stored?.complete ? stored.size : await this.fallback.getSize(key).catch(() => -1);
    if (fallback >= 0) return fallback;
    if (!this.fallbackOnly) try { return (await (await (await this.directory()).getFileHandle(key)).getFile()).size; } catch {}
    return -1;
  }
  async list() { const entries = await this.fallback.list(); if (!this.fallbackOnly) try { for await (const [key, value] of await this.directory()) if (value.kind === 'file') entries.push({ key, size: (await value.getFile()).size }); } catch { this.fallbackOnly = true; } return entries; }
  async delete(key) { if (!key || /[/\\]/.test(key)) return; await this.fallback.delete(key); if (!this.fallbackOnly) try { await (await this.directory()).removeEntry(key); } catch (e) { if (e.name !== 'NotFoundError') this.fallbackOnly = true; } }
  async write(key, stream) {
    if (this.fallbackOnly) return this.fallback.write(key, stream);
    await this.fallback.delete(key);
    const worker = new Worker(new URL('assets/vault-worker.js', document.baseURI), { type: 'module' });
    const send = data => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('El almacenamiento del navegador no respondió. Vuelve a intentarlo fuera de navegación privada.')), 30000);
      const finish = error => { clearTimeout(timer); if (error) reject(error); else resolve(); };
      worker.onmessage = ({ data }) => finish(data.error ? Object.assign(Error(data.error), { name: data.name || 'Error' }) : null);
      worker.onerror = e => finish(Error(e.message || 'No se pudo guardar el modelo.'));
      try { worker.postMessage(data); } catch (error) { finish(error); }
    });
    try { await send({ type: 'open', key }); }
    catch { worker.terminate(); this.fallbackOnly = true; return this.fallback.write(key, stream); }
    const reader = stream.getReader();
    try {
      while (true) { const { done, value } = await reader.read(); if (done) break; await send({ type: 'write', bytes: value }); }
      await send({ type: 'close' });
    } catch (e) { await reader.cancel().catch(() => {}); throw e; }
    finally { reader.releaseLock(); worker.terminate(); }
  }
}
