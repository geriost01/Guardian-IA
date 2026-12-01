import { pipeline, env } from '@huggingface/transformers';
import { VOICE_REVISION } from './catalog.js';
env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL('../runtime/ort/', import.meta.url).href;
let transcriber;
self.onmessage = async ({ data }) => {
  try {
    env.allowLocalModels = !!data.offline;
    transcriber ||= await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', { revision: VOICE_REVISION, dtype: 'q8', device: 'wasm', local_files_only: data.offline, progress_callback: p => self.postMessage({ type: 'progress', progress: p }) });
    if (data.type === 'install') { self.postMessage({ type: 'ready' }); return; }
    const result = await transcriber(data.audio, { language: 'spanish', task: 'transcribe', return_timestamps: false, chunk_length_s: 25 });
    self.postMessage({ type: 'transcript', text: result.text });
  } catch (e) { self.postMessage({ type: 'error', message: e.message }); }
};
