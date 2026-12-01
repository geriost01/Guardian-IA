// Chunked IndexedDB fallback for browsers without usable OPFS handles.
export class BlobVault {
  constructor() { this.connection = null; }
  async db() {
    return this.connection ||= new Promise((resolve, reject) => {
      const r = indexedDB.open('guardian-model-blobs-v2', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('chunks'); r.result.createObjectStore('files'); };
      r.onsuccess = () => {
        const db = r.result;
        db.onclose = () => { this.connection = null; };
        db.onversionchange = () => { db.close(); this.connection = null; };
        resolve(db);
      };
      r.onerror = () => { this.connection = null; reject(r.error); };
    });
  }
  async get(store, key) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const db = await this.db();
        return await new Promise((resolve, reject) => { const r = db.transaction(store).objectStore(store).get(key); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
      } catch (error) {
        if (error.name !== 'InvalidStateError' || attempt) throw error;
        this.resetConnection();
      }
    }
  }
  async put(store, key, value) { const db = await this.db(); return new Promise((resolve, reject) => { const t = db.transaction(store, 'readwrite'); const r = t.objectStore(store).put(value, key); r.onerror = () => reject(r.error || Error('No se pudo escribir en el almacenamiento local.')); t.oncomplete = resolve; t.onerror = () => reject(t.error || r.error || Error('Falló la escritura local.')); t.onabort = () => reject(t.error || r.error || Error('El navegador canceló la escritura local.')); }); }
  async read(key) {
    const file = await this.get('files', key);
    if (!file?.complete) return null;
    const chunks = [];
    // Release each JS buffer before reading the next one; Blob parts avoid a
    // second model-sized ArrayBuffer allocation when assembling the final file.
    for (let i = 0; i < file.count; i++) { const chunk = await this.get('chunks', [key, i]); if (!chunk) return null; chunks.push(new Blob([chunk])); }
    const blob = new Blob(chunks);
    return blob.size === file.size ? blob : null;
  }
  async *blocks(key) {
    const file = await this.get('files', key);
    if (!file?.complete) throw Error('El archivo guardado sigue incompleto.');
    let size = 0;
    for (let i = 0; i < file.count; i++) {
      const chunk = await this.get('chunks', [key, i]);
      if (!chunk) throw Error('Falta un bloque del archivo guardado.');
      const bytes = new Uint8Array(chunk);
      size += bytes.byteLength;
      if (size > file.size) throw Error('El archivo guardado supera su tamaño registrado.');
      yield bytes;
    }
    if (size !== file.size) throw Error('El archivo guardado está incompleto.');
  }
  resetConnection() {
    const previous = this.connection;
    this.connection = null;
    previous?.then(db => db.close()).catch(() => {});
  }
  async getSize(key) { const file = await this.get('files', key); return file?.complete ? file.size : -1; }
  async list() { const db = await this.db(); return new Promise((resolve, reject) => { const r = db.transaction('files').objectStore('files').getAll(); r.onsuccess = () => resolve(r.result.filter(f => f.complete).map(f => ({ key: f.key, size: f.size }))); r.onerror = () => reject(r.error); }); }
  async delete(key) {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const t = db.transaction(['chunks', 'files'], 'readwrite');
      t.objectStore('files').delete(key);
      t.objectStore('chunks').delete(IDBKeyRange.bound([key, 0], [key, Number.MAX_SAFE_INTEGER]));
      t.oncomplete = resolve; t.onerror = () => reject(t.error);
    });
  }
  async write(key, stream) {
    await this.delete(key);
    await this.put('files', key, { key, complete: false, size: 0, count: 0 });
    const reader = stream.getReader(); let pieces = [], pending = 0, size = 0, count = 0;
    const flush = async () => {
      if (!pending) return;
      // Some WebKit stores reject Blob values; bounded binary blocks avoid that path.
      const block = new Uint8Array(pending); let offset = 0;
      for (const piece of pieces) { block.set(piece, offset); offset += piece.byteLength; }
      await this.put('chunks', [key, count++], block.buffer); pieces = []; pending = 0;
    };
    try {
      while (true) { const { done, value } = await reader.read(); if (done) break; pieces.push(value); pending += value.byteLength; size += value.byteLength; if (pending >= 8 * 1024 * 1024) await flush(); }
      await flush();
      await this.put('files', key, { key, complete: true, size, count });
    } catch (e) { await reader.cancel().catch(() => {}); await this.delete(key); throw e; }
    finally { reader.releaseLock(); }
  }
}
