export async function withDeadline(operation, milliseconds, message, signal) {
  signal?.throwIfAborted();
  let timer, abort;
  try {
    return await Promise.race([
      Promise.resolve().then(() => { signal?.throwIfAborted(); return operation(); }),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error(message), { name: 'TimeoutError' })), milliseconds);
        abort = () => reject(signal.reason);
        signal?.addEventListener('abort', abort, { once: true });
      }),
    ]);
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

export async function loadWithFallback(createRuntime, blob, params, {
  gpuMs = 90000, cpuMs = 180000, onFallback = () => {}, onProgress = () => {}, signal,
} = {}) {
  const attempts = params.n_gpu_layers ? [params, { ...params, n_gpu_layers: 0 }] : [params];
  for (let i = 0; i < attempts.length; i++) {
    signal?.throwIfAborted();
    const runtime = createRuntime();
    const started = performance.now();
    const backend = attempts[i].n_gpu_layers ? 'gpu' : 'cpu';
    const timeoutMs = backend === 'gpu' ? gpuMs : cpuMs;
    const progress = () => onProgress({ elapsedSeconds: Math.floor((performance.now() - started) / 1000), deadlineSeconds: Math.ceil(timeoutMs / 1000), backend });
    const heartbeat = setInterval(progress, 1000);
    try {
      progress();
      await withDeadline(() => runtime.loadModel(Array.isArray(blob) ? blob : [blob], attempts[i]), timeoutMs,
        'La carga del modelo no termino a tiempo. El modelo descargado se conserva.', signal);
      signal?.throwIfAborted();
      return runtime;
    } catch (error) {
      // Do not reuse a runtime whose initialization may still be suspended.
      await withDeadline(() => runtime.exit(), 5000, 'No se pudo cerrar el motor anterior.').catch(() => {});
      signal?.throwIfAborted();
      if (i === attempts.length - 1) throw error;
      onFallback(error);
    } finally { clearInterval(heartbeat); }
  }
}
