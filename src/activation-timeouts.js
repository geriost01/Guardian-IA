const DEFAULT_TIMEOUTS = Object.freeze({ gpuMs: 90_000, cpuMs: 180_000 });
const IOS_TIMEOUTS = Object.freeze({ gpuMs: 180_000, cpuMs: 720_000 });

export function activationTimeouts({ userAgent = '', platform = '', maxTouchPoints = 0 } = {}) {
  const appleMobile = /iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  return appleMobile ? IOS_TIMEOUTS : DEFAULT_TIMEOUTS;
}
