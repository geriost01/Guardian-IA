const DB_NAME = 'guardian-v2';
let connection;
export function db() {
  return connection ||= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = () => { for (const name of ['threads', 'settings', 'modules', 'messenger-settings', 'messenger-session', 'messenger-conversations', 'messenger-messages', 'messenger-outbox', 'messenger-room', 'messenger-room-messages']) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: 'id' }); };
    req.onsuccess = () => {
      const database = req.result;
      database.onclose = () => { connection = null; };
      database.onversionchange = () => { database.close(); connection = null; };
      resolve(database);
    };
    req.onerror = () => { connection = null; reject(req.error); };
  });
}
async function transaction(store, mode = 'readonly') {
  try { return (await db()).transaction(store, mode); }
  catch (error) {
    if (error.name !== 'InvalidStateError') throw error;
    connection = null;
    return (await db()).transaction(store, mode);
  }
}
export async function readAll(store) {
  const tx = await transaction(store);
  return new Promise((resolve, reject) => { const r = tx.objectStore(store).getAll(); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
}
export async function readMany(store, ids) {
  const keys = [...new Set(ids)];
  if (!keys.length) return [];
  const tx = await transaction(store);
  return new Promise((resolve, reject) => {
    const results = [];
    let remaining = keys.length;
    let settled = false;
    const fail = error => {
      if (settled) return;
      settled = true;
      reject(error || Error('No se pudieron leer los datos.'));
    };
    tx.onerror = () => fail(tx.error);
    tx.onabort = () => fail(tx.error);
    for (const key of keys) {
      const request = tx.objectStore(store).get(key);
      request.onsuccess = () => {
        if (request.result !== undefined) results.push(request.result);
        remaining--;
        if (!remaining && !settled) {
          settled = true;
          resolve(results);
        }
      };
      request.onerror = () => fail(request.error);
    }
  });
}
export async function write(store, value) {
  const tx = await transaction(store, 'readwrite');
  return new Promise((resolve, reject) => { tx.objectStore(store).put(value); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || Error('No se guardaron los datos.')); });
}
export async function clearStore(store) {
  const tx = await transaction(store, 'readwrite');
  return new Promise((resolve, reject) => {
    tx.objectStore(store).clear();
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || Error('No se borraron los datos.'));
  });
}
export async function writeAtomic(puts = [], deletes = [], clears = []) {
  const names = [...new Set([...puts.map(item => item.store), ...deletes.map(item => item.store), ...clears])];
  if (!names.length) return;
  const run = async () => {
    const database = await db();
    let tx;
    try {
      tx = database.transaction(names, "readwrite");
      for (const store of clears) tx.objectStore(store).clear();
      for (const item of puts) tx.objectStore(item.store).put(item.value);
      for (const item of deletes) tx.objectStore(item.store).delete(item.id);
    } catch (error) {
      if (error.name !== "InvalidStateError") throw error;
      connection = null;
      return run();
    }
    return new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || Error("No se guardaron los datos."));
    });
  };
  return run();
}

export async function remove(store, id) {
  const tx = await transaction(store, 'readwrite');
  return new Promise((resolve, reject) => { tx.objectStore(store).delete(id); tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || Error('No se eliminaron los datos.')); });
}
export function newThread() { return { id: crypto.randomUUID(), title: 'Nueva conversación', messages: [], updatedAt: Date.now() }; }
export async function migrateLegacy() {
  const settings = await readAll('settings');
  if (settings.some(s => s.id === 'legacy-migrated')) return;
  let legacy;
  try { legacy = JSON.parse(localStorage.getItem('guardian_chat_threads_v51') || '[]'); } catch { legacy = []; }
  if (Array.isArray(legacy)) for (const t of legacy) {
    if (!Array.isArray(t.messages)) continue;
    await write('threads', { id: `legacy-${t.id}`, title: String(t.title || 'Conversación importada'), updatedAt: t.updatedAt || Date.now(), messages: t.messages.filter(m => typeof m.text === 'string').map(m => ({ id: crypto.randomUUID(), role: m.role === 'user' ? 'user' : 'assistant', content: m.text, at: m.at || Date.now(), mode: 'legacy' })) });
  }
  await write('settings', { id: 'legacy-migrated', value: true });
}
