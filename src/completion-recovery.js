import { completeWithGuard } from './completion-guard.js';

// Retry only before any text is exposed, so partial answers are never duplicated.
export async function completeWithRecovery(runtime, options, onChunk, {
  backend = 'cpu', recover, signal, onReset, gpuFirstTokenMs = 60000,
  ...guard
} = {}) {
  let emitted = false;
  const receive = chunk => {
    if (chunk.choices?.some(choice => choice.delta?.content)) emitted = true;
    onChunk(chunk);
  };
  try {
    await completeWithGuard(runtime, options, receive, {
      ...guard, signal, onReset,
      ...(backend === 'gpu' ? { firstTokenMs: gpuFirstTokenMs } : {}),
    });
  } catch (error) {
    signal?.throwIfAborted();
    if (backend !== 'gpu' || emitted || error.name !== 'TimeoutError' || !recover) throw error;
    const replacement = await recover();
    signal?.throwIfAborted();
    await completeWithGuard(replacement, options, receive, { ...guard, signal, onReset });
  }
}
