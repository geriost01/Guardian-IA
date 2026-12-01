export function createActivationDiagnosticWriter(persist, { intervalMs = 15_000, now = Date.now } = {}) {
  let lastSavedAt = -Infinity;
  let pending = Promise.resolve();

  return (diagnostic, { force = false } = {}) => {
    if (!diagnostic) return pending;
    const timestamp = now();
    if (!force && timestamp - lastSavedAt < intervalMs) return pending;
    lastSavedAt = timestamp;
    const snapshot = { ...diagnostic, updatedAt: new Date(timestamp).toISOString() };
    pending = pending.catch(() => {}).then(() => persist(snapshot)).catch(() => {});
    return pending;
  };
}
