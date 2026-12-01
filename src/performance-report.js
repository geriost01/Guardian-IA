const numeric = value => Number.isFinite(value) && value >= 0 ? value : null;
const backends = new Set(['cpu', 'gpu']);

export function responseTimingText(threads) {
  const latest = responseMetrics(threads, 1)[0];
  if (!latest) return 'Todavía no hay tiempos guardados de respuestas del modelo en este dispositivo.';
  const seconds = value => `${(value / 1000).toLocaleString('es', {minimumFractionDigits:1, maximumFractionDigits:1})} s`;
  const first = latest.firstTokenMilliseconds === null ? 'Primera palabra: sin medición.' : `Primera palabra: ${seconds(latest.firstTokenMilliseconds)}.`;
  const end = latest.stopped ? 'Hasta detenerla' : latest.truncated ? 'Hasta el límite de respuesta' : 'Respuesta completa';
  return `${first} ${end}: ${seconds(latest.milliseconds)}. Última respuesta del modelo en este dispositivo; los cálculos directos no se incluyen.`;
}

// Export timings only, never prompts, answers, attachments or conversation IDs.
export function responseMetrics(threads, limit = 12) {
  if (!Array.isArray(threads)) return [];
  return threads.flatMap(thread => Array.isArray(thread?.messages) ? thread.messages : [])
    .filter(message => message?.role === 'assistant' && message.mode === 'model' && numeric(message.milliseconds) !== null)
    .sort((a, b) => (numeric(b.at) || 0) - (numeric(a.at) || 0))
    .slice(0, Math.max(0, Math.min(12, Math.floor(numeric(limit) ?? 12))))
    .map(message => ({
      milliseconds: numeric(message.milliseconds),
      firstTokenMilliseconds: numeric(message.firstTokenMilliseconds),
      selectedBackend: backends.has(message.backend) ? message.backend : null,
      truncated: message.truncated === true,
      stopped: message.stopped === true,
      timings: Object.fromEntries(['cache_n', 'prompt_n', 'prompt_ms', 'predicted_n', 'predicted_ms'].map(key => [key, numeric(message.timings?.[key])])),
    }));
}
