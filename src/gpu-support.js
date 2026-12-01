import { withDeadline } from './model-loading.js';

// ggml-webgpu needs shader-f16; an adapter alone does not establish support.
export async function probeGpu(gpu, { timeoutMs = 5000 } = {}) {
  if (!gpu) return { usable: false, reason: 'unavailable' };
  try {
    const adapter = await withDeadline(() => gpu.requestAdapter(), timeoutMs, 'GPU probe timed out');
    if (!adapter) return { usable: false, reason: 'no-adapter' };
    if (!adapter.features?.has('shader-f16')) return { usable: false, reason: 'missing-shader-f16' };
    return { usable: true, reason: 'supported' };
  } catch (error) {
    return { usable: false, reason: error?.name === 'TimeoutError' ? 'probe-timeout' : 'probe-error' };
  }
}
