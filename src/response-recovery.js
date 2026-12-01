export function recoverResponses(messages) {
  const recovered = messages.filter(m => m.content || m.pending).map(m => {
    if (m.role !== 'assistant' || !m.pending) return m;
    const { pending, ...rest } = m;
    return { ...rest, content: m.content || 'Respuesta detenida.', stopped: true };
  });
  if (recovered.at(-1)?.role === 'user') {
    recovered.push({ id: crypto.randomUUID(), role: 'assistant', content: 'Respuesta detenida.', stopped: true, at: Date.now() });
  }
  return recovered;
}

// Keep one active write and only the newest pending snapshot on slow storage.
export function responseCheckpoint(persist, { interval = 1500, now = () => performance.now(), onError = () => {} } = {}) {
  let last = -Infinity, writes = null, pending = null;
  return {
    capture(thread, { force = false } = {}) {
      const time = now();
      if (!force && time - last < interval) return;
      last = time;
      const snapshot = structuredClone(thread);
      if (writes) { pending = snapshot; return; }
      writes = Promise.resolve().then(async () => {
        let next = snapshot;
        try {
          while (next) {
            try { await persist(next); } catch (error) { try { onError(error); } catch {} }
            next = pending;
            pending = null;
          }
        } finally { writes = null; }
      });
    },
    flush() { return writes || Promise.resolve(); },
  };
}
