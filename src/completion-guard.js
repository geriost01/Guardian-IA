// AbortSignal alone cannot interrupt a stalled WASM worker awaiting get_result.
export async function completeWithGuard(runtime, options, onChunk, {
  signal, onReset = () => {}, firstTokenMs = 300000, idleMs = 90000, abortGraceMs = 1500,
} = {}) {
  signal?.throwIfAborted();
  const controller = new AbortController();
  let watchdog, abortTimer, accepting = true, resetRequired = false, completed = false, interrupt;
  let processed = 0, textStarted = false;
  const interrupted = new Promise((_, reject) => { interrupt = reject; });
  const stop = error => {
    resetRequired = true;
    accepting = false;
    controller.abort();
    interrupt(error);
  };
  const arm = milliseconds => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => stop(new DOMException('El modelo dejó de responder. Puedes reintentar; no necesitas descargarlo otra vez.', 'TimeoutError')), milliseconds);
  };
  const abort = () => {
    clearTimeout(watchdog);
    accepting = false;
    controller.abort();
    abortTimer = setTimeout(() => stop(new DOMException('Respuesta detenida.', 'AbortError')), abortGraceMs);
  };
  signal?.addEventListener('abort', abort, { once: true });
  arm(firstTokenMs);
  try {
    const consume = async () => {
      const stream = await runtime.createChatCompletion({ ...options, stream: true, abortSignal: controller.signal });
      for await (const chunk of stream) {
        controller.signal.throwIfAborted();
        if (!accepting) return;
        const hasText = chunk.choices?.some(choice => choice.delta?.content);
        if (hasText) textStarted = true;
        const progress = chunk.prompt_progress?.processed;
        // Processing context is useful work too; repeated heartbeats are not.
        if (!textStarted && Number.isFinite(progress) && progress > processed) {
          processed = progress;
          arm(firstTokenMs);
        }
        if (hasText || chunk.choices?.some(choice => choice.finish_reason)) arm(idleMs);
        onChunk(chunk);
      }
      controller.signal.throwIfAborted();
    };
    await Promise.race([consume(), interrupted]);
    completed = true;
  } finally {
    accepting = false;
    clearTimeout(watchdog);
    clearTimeout(abortTimer);
    signal?.removeEventListener('abort', abort);
    if (!completed) {
      controller.abort();
      if (!signal?.aborted) resetRequired = true;
    }
    if (resetRequired) {
      try { await runtime.exit(); }
      finally { onReset(); }
    }
  }
}
