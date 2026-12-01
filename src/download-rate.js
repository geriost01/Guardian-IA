export function createDownloadRateEstimator({ windowMs = 12000, minElapsedMs = 2000, minBytesPerSecond = 256 } = {}) {
  let samples = [];
  return {
    reset() { samples = []; },
    update(received, total, now = performance.now()) {
      if (!Number.isFinite(received) || !Number.isFinite(total) || !Number.isFinite(now) || received < 0 || total <= 0 || now < 0) {
        samples = [];
        return null;
      }
      const last = samples.at(-1);
      if (last && (received < last.bytes || now < last.at)) samples = [];
      const current = { bytes: received, at: now };
      if (samples.at(-1)?.at === now) samples[samples.length - 1] = current;
      else samples.push(current);

      const cutoff = now - windowMs;
      while (samples.length > 2 && samples[1].at < cutoff) samples.shift();
      const first = samples[0];
      const elapsedMs = now - first.at;
      const movedBytes = received - first.bytes;
      if (elapsedMs < minElapsedMs || movedBytes <= 0) return null;

      const bytesPerSecond = movedBytes * 1000 / elapsedMs;
      if (!Number.isFinite(bytesPerSecond) || bytesPerSecond < minBytesPerSecond) return null;
      return {
        bytesPerSecond: Math.round(bytesPerSecond),
        remainingSeconds: Math.ceil(Math.max(0, total - received) / bytesPerSecond),
        sampleSeconds: Math.round(elapsedMs / 100) / 10,
      };
    },
  };
}

export function formatDownloadRemaining(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
