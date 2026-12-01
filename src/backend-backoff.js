const KEY = 'guardian-gpu-backoff:wllama-3.6.1';
const COOLDOWN = 60 * 60 * 1000;

// A failed accelerator should not cost another timeout on every page reload.
// Session storage limits this preference to the current tab and browser session.
export function gpuCoolingDown(storage, model, now = Date.now()) {
  try {
    const value = JSON.parse(storage.getItem(KEY));
    return value?.model === model && Number.isFinite(value.at)
      && now >= value.at && now - value.at < COOLDOWN;
  } catch { return false; }
}

export function rememberGpuFailure(storage, model, now = Date.now()) {
  try { storage.setItem(KEY, JSON.stringify({ model, at: now })); }
  catch { /* Storage restrictions must not prevent CPU recovery. */ }
}
