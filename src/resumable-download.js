import { BlobVault } from './blob-vault.js';
import { withDeadline } from './model-loading.js';

function cancelQuietly(stream) {
  // A broken connection can leave cancel() pending too; cleanup must not lock Resume.
  try { Promise.resolve(stream?.cancel()).catch(() => {}); } catch {}
}

async function resolveRangeUrl(model, offset, { signal, fetcher, idleMs }) {
  if (!model.resumeResolver) return model.url;
  const endpoint = new URL(model.resumeResolver);
  endpoint.searchParams.set('offset', String(offset));
  let response;
  try {
    response = await withDeadline(() => fetcher(endpoint.href, { cache: 'no-store', signal }), idleMs, 'El servidor tardó demasiado en preparar la reanudación. El progreso guardado se conserva.', signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    throw Object.assign(new Error('No se pudo preparar la reanudación. El progreso guardado se conserva; vuelve a intentarlo.'), { name: 'NetworkError' });
  }
  if (!response.ok) throw Error(`No se pudo preparar la reanudación (HTTP ${response.status}). El progreso guardado se conserva.`);
  let result;
  try { result = await response.json(); }
  catch { throw Error('El servidor no entregó una dirección válida para reanudar. El progreso guardado se conserva.'); }
  if (result?.offset !== offset || typeof result.url !== 'string') {
    throw Error('El servidor no confirmó el punto de reanudación. El progreso guardado se conserva.');
  }
  let target;
  try { target = new URL(result.url); }
  catch { throw Error('El servidor entregó una dirección de reanudación no válida. El progreso guardado se conserva.'); }
  const host = target.hostname.toLowerCase();
  const trustedHost = host === 'hf.co' || host.endsWith('.hf.co') || host === 'huggingface.co' || host.endsWith('.huggingface.co');
  if (target.protocol !== 'https:' || !trustedHost) {
    throw Error('El servidor entregó un destino no autorizado para la descarga. El progreso guardado se conserva.');
  }
  return target.href;
}

// Data and checkpoint commit together: a closed tab can lose only the current block.
async function checkpoint(vault, key, file, block, signal) {
  let tx;
  const stalled = 'El almacenamiento no respondió. El progreso confirmado se conserva.';
  try {
    const db = await withDeadline(() => vault.db(), 30000, stalled, signal);
    await withDeadline(() => new Promise((resolve, reject) => {
      tx = db.transaction(['files', 'chunks'], 'readwrite', { durability: 'strict' });
      if (block) tx.objectStore('chunks').put(block, [key, file.count - 1]);
      tx.objectStore('files').put(file, key);
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error || Error('No se pudo guardar el progreso.'));
    }), 30000, stalled, signal);
  } catch (error) {
    try { tx?.abort(); } catch {}
    if (error.name === 'TimeoutError' || error.name === 'InvalidStateError') vault.resetConnection?.();
    throw error;
  }
}

export async function downloadResumable(model, key, { signal, onProgress = () => {}, vault = new BlobVault(), fetcher = fetch, blockSize = 4 * 1024 * 1024, idleMs = 30000, parallelRanges = model.parallelRanges || 1 } = {}) {
  signal?.throwIfAborted();
  let file;
  try { file = await withDeadline(() => vault.get('files', key), 30000, 'El almacenamiento no respondió. Vuelve a intentarlo.', signal); }
  catch (error) { vault.resetConnection?.(); throw error; }
  if (file?.revision !== model.sha256 || file?.total !== model.bytes) {
    await vault.delete(key);
    file = { key, revision: model.sha256, total: model.bytes, size: 0, count: 0, complete: false };
    await checkpoint(vault, key, file, undefined, signal);
  }
  onProgress(file.size);
  if (file.complete) return;
  if (file.size === model.bytes) { await checkpoint(vault, key, { ...file, complete: true }, undefined, signal); return; }
  signal?.throwIfAborted();
  const controller = new AbortController();
  const abort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  let reader, response, block = new Uint8Array(blockSize), used = 0, saving = false;
  const stalled = 'La conexión dejó de enviar datos. El progreso está guardado; pulsa Continuar descarga para reintentarlo.';
  try {
    const request = async (url, range = null) => {
      const pending = Promise.resolve().then(() => {
        controller.signal.throwIfAborted();
        const offset = range?.offset ?? file.size;
        const end = range?.end;
        const ranged = range !== null || file.size > 0;
        return fetcher(url, { signal: controller.signal, cache: 'no-store', headers: ranged ? { Range: `bytes=${offset}-${end ?? ''}` } : {} });
      });
      pending.then(result => { if (controller.signal.aborted) cancelQuietly(result.body); }, () => {});
      try { return await withDeadline(() => pending, idleMs, stalled, controller.signal); }
      catch (error) {
        if (!controller.signal.aborted && (error instanceof TypeError || error.name === 'NetworkError')) {
          throw Object.assign(new Error('La conexión se interrumpió. El progreso guardado se conserva; revisa internet y pulsa Continuar descarga.'), { name: 'NetworkError' });
        }
        throw error;
      }
    };

    const fetchRange = async (offset, length, onReceived) => {
      const end = offset + length - 1;
      const range = { offset, end };
      let url = model.resumeResolver
        ? await resolveRangeUrl(model, offset, { signal: controller.signal, fetcher, idleMs })
        : model.url;
      let response = await request(url, range);
      if ([200, 403, 410].includes(response.status) || (response.status === 206 && !response.headers.get('content-range'))) {
        cancelQuietly(response.body);
        if (model.resumeResolver) url = await resolveRangeUrl(model, offset, { signal: controller.signal, fetcher, idleMs });
        else {
          const fresh = new URL(model.url, globalThis.location?.href || 'http://localhost');
          fresh.searchParams.set('guardian_resume', `${offset}-${Date.now()}`);
          url = fresh.href;
        }
        response = await request(url, range);
      }
      if (!response.ok || !response.body) throw Error(`No se pudo continuar la descarga (HTTP ${response.status}).`);
      if (response.status !== 206) {
        throw Error('El servidor no respetó el tramo solicitado. El progreso confirmado se conserva; vuelve a intentar la descarga.');
      }
      const contentRange = response.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
      if (!contentRange || Number(contentRange[1]) !== offset || Number(contentRange[2]) !== end || Number(contentRange[3]) !== model.bytes) {
        cancelQuietly(response.body);
        throw Error('El servidor no confirmó uno de los tramos. El progreso confirmado se conserva.');
      }
      const reader = response.body.getReader();
      const output = new Uint8Array(length);
      let received = 0;
      try {
        while (true) {
          const { done, value } = await withDeadline(() => reader.read(), idleMs, stalled, controller.signal);
          if (done) break;
          if (received + value.byteLength > length) throw Error('El servidor envió más bytes de los solicitados.');
          output.set(value, received);
          received += value.byteLength;
          onReceived(value.byteLength);
        }
      } catch (error) {
        cancelQuietly(reader);
        throw error;
      } finally {
        try { reader.releaseLock(); } catch {}
      }
      if (received !== length) throw Object.assign(new Error('El tramo llegó incompleto. El progreso confirmado se conserva; vuelve a continuar.'), { name: 'NetworkError' });
      return output.buffer;
    };

    const lanes = Math.min(4, Math.max(1, Math.floor(parallelRanges) || 1));
    if (lanes > 1) {
      while (file.size < model.bytes) {
        controller.signal.throwIfAborted();
        const batchStart = file.size;
        const ranges = [];
        for (let lane = 0; lane < lanes; lane++) {
          const offset = batchStart + lane * blockSize;
          if (offset >= model.bytes) break;
          ranges.push({ offset, length: Math.min(blockSize, model.bytes - offset) });
        }
        let received = 0;
        const completed = new Map();
        let commitQueue = Promise.resolve();
        const commitReady = async () => {
          while (completed.has(file.size)) {
            controller.signal.throwIfAborted();
            const buffer = completed.get(file.size);
            completed.delete(file.size);
            const next = { ...file, count: file.count + 1, size: file.size + buffer.byteLength };
            saving = true;
            await checkpoint(vault, key, next, buffer, controller.signal);
            file = next;
            saving = false;
            onProgress(file.size, { received: Math.max(file.size, batchStart + received) });
          }
        };
        try {
          await Promise.all(ranges.map(async ({ offset, length }) => {
            const buffer = await fetchRange(offset, length, delta => {
              received += delta;
              onProgress(file.size, { received: Math.max(file.size, batchStart + received) });
            });
            completed.set(offset, buffer);
            const commit = commitQueue.then(commitReady);
            commitQueue = commit.catch(() => {});
            await commit;
          }));
        } catch (error) {
          if (!controller.signal.aborted) controller.abort(error);
          throw error;
        }
      }
      await checkpoint(vault, key, { ...file, complete: true }, undefined, controller.signal);
      return;
    }

    response = await request(file.size ? await resolveRangeUrl(model, file.size, { signal: controller.signal, fetcher, idleMs }) : model.url);
    // Signed CDN links can expire or be cached while Safari is paused. Resolve
    // a fresh direct link once; the browser then sends Range to the final host.
    if (file.size && ([200, 403, 410].includes(response.status) || (response.status === 206 && !response.headers.get('content-range')))) {
      cancelQuietly(response.body);
      const freshUrl = model.resumeResolver
        ? await resolveRangeUrl(model, file.size, { signal: controller.signal, fetcher, idleMs })
        : (() => {
          const fresh = new URL(model.url, globalThis.location?.href || 'http://localhost');
          fresh.searchParams.set('guardian_resume', `${file.size}-${Date.now()}`);
          return fresh.href;
        })();
      response = await request(freshUrl);
    }
    if (!response.ok || !response.body) throw Error(`No se pudo continuar la descarga (HTTP ${response.status}).`);
    if (response.status === 206) {
      const range = response.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/);
      if (!range || Number(range[1]) !== file.size || Number(range[3]) !== model.bytes) {
        throw Error('El servidor no confirmó el tramo solicitado. El progreso sigue guardado.');
      }
    } else if (response.status === 200 && file.size) {
      throw Error('El servidor no respetó la reanudación. Tus datos siguen guardados; vuelve a pulsar Continuar descarga. No se descargará de nuevo el tramo anterior.');
    } else if (response.status !== 200) throw Error('Respuesta de descarga no válida.');
    reader = response.body.getReader();
    const progress = () => onProgress(file.size, { received: file.size + used });
    progress();
    while (true) {
      const { done, value } = await withDeadline(() => reader.read(), idleMs, stalled, controller.signal);
      if (done) break;
      let offset = 0;
      while (offset < value.byteLength) {
        const length = Math.min(blockSize - used, value.byteLength - offset);
        if (file.size + used + length > model.bytes) throw Error('La descarga supera el tamaño esperado.');
        block.set(value.subarray(offset, offset + length), used); used += length; offset += length;
        if (used === blockSize || file.size + used === model.bytes) {
          const next = { ...file, count: file.count + 1, size: file.size + used };
          saving = true;
          await checkpoint(vault, key, next, block.slice(0, used).buffer, controller.signal);
          file = next; used = 0; saving = false; progress();
        }
      }
      progress();
    }
    controller.signal.throwIfAborted();
    if (file.size !== model.bytes) throw Error('Descarga incompleta. El progreso está guardado; vuelve a continuar.');
    await checkpoint(vault, key, { ...file, complete: true }, undefined, controller.signal);
  } catch (error) {
    // A normal pause/network failure can persist the unfinished block too. Never
    // retry an uncertain transaction or label this unverified file complete.
    if (used && !saving) {
      const next = { ...file, count: file.count + 1, size: file.size + used };
      try {
        await checkpoint(vault, key, next, block.slice(0, used).buffer);
        onProgress(next.size, { received: next.size });
      } catch {}
    }
    throw error;
  } finally {
    signal?.removeEventListener('abort', abort);
    controller.abort();
    cancelQuietly(reader || response?.body);
    // Safari may reject releaseLock() while a read is still pending. That
    // cleanup failure must not replace AbortError or leave the IDB connection
    // cached, otherwise the next same-page resume can remain stuck.
    try { reader?.releaseLock(); } catch {}
    try { vault.resetConnection?.(); } catch {}
  }
}
