import { mathRequest } from './math-request.js';

let idleWorker, idleTimer;

export function calculateExtended(input, signal, options) {
  const request = mathRequest(input, options);
  if (!request) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const worker = idleWorker || new Worker(new URL('assets/math-worker.js', document.baseURI), { type: 'module' });
    idleWorker = null; clearTimeout(idleTimer);
    let settled = false;
    const finish = (value, error, reusable = false) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer); signal?.removeEventListener('abort', abort);
      worker.onmessage = worker.onerror = null;
      if (reusable && !idleWorker) {
        // Reuse only completed workers; cancelled computations must not leak into the next request.
        idleWorker = worker;
        idleTimer = setTimeout(() => { idleWorker = null; worker.terminate(); }, 60000);
      } else worker.terminate();
      if (error) reject(error); else resolve(value);
    };
    const abort = () => finish(null, signal.reason || new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => finish('El cálculo superó el tiempo disponible. Divide el ejercicio en partes más pequeñas.'), 8000);
    worker.onmessage = event => finish(event.data, undefined, true);
    worker.onerror = () => finish(null);
    signal?.addEventListener('abort', abort, { once: true });
    try { worker.postMessage(request); } catch (error) { finish(null, error); }
  });
}
