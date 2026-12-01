import { Wllama, CacheManager } from '@wllama/wllama';
import { ModelVault } from './vault.js';
import { MODELS } from './catalog.js';
import { buildMessages, calculate, cleanAnswer, isPersonalFactRecallQuestion, offlineFallback, retrievalQuery } from './core.js';
import { readAll, write, remove } from './storage.js';
import { calculateExtended } from './math-client.js';
import { mathRequest } from './math-request.js';
import { installationError } from './storage-health.js';
import { RETIRED_MODELS } from './retired-models.js';
import { downloadResumable } from './resumable-download.js';
import { completeWithRecovery } from './completion-recovery.js';
import { loadWithFallback, withDeadline } from './model-loading.js';
import { formatConversation } from './conversation-format.js';
import { addReplyLanguageHint, addSpeakerPerspectiveHint, normalizeConversationForModel } from './colloquial-spanish.js';
import { gpuCoolingDown, rememberGpuFailure } from './backend-backoff.js';
import { probeGpu } from './gpu-support.js';
import { runtimeThreads } from './runtime-threads.js';
import { BlobVault } from './blob-vault.js';
import { verifyModelWithRetry } from './verify-model.js';
import { prepareModelShards } from './model-shards.js';
import { activationTimeouts } from './activation-timeouts.js';
import { acquireScreenWakeLock } from './screen-wake-lock.js';
import { responseTokenLimit } from './response-budget.js';
import { createActivationDiagnosticWriter } from './activation-diagnostics.js';

const asset = p => new URL(p, document.baseURI).href;
export class LocalEngine extends EventTarget {
  constructor() { super(); this.status = 'idle'; this.modelId = null; this.runtime = null; this.loading = null; this.generating = false; this.needsReload = false; this.downloadVault = new BlobVault(); this.activationDiagnostic = null; this.activationStartedAt = null; this.writeActivationDiagnostic = createActivationDiagnosticWriter(value => write('settings', { id: 'activation-diagnostic', value })); }
  notify(status, detail = {}) {
    this.status = status;
    if (status === 'loading' && this.activationStartedAt !== null) this.activationHeartbeatDetail = { ...detail };
    this.dispatchEvent(new CustomEvent('state', { detail: { status, ...detail } }));
  }
  gpuBackoffStorage() { try { return sessionStorage; } catch { return null; } }
  rememberGpuFailure(id) { this.preferCPU = true; rememberGpuFailure(this.gpuBackoffStorage(), id); }
  async recordActivationFailure(id, error) {
    const cancelled = error?.name === 'AbortError';
    this.activationDiagnostic = {
      modelBytes: MODELS.find(model => model.id === id)?.bytes ?? null,
      stage: this.activationDiagnostic?.stage || 'activation',
      backend: this.activationDiagnostic?.backend || this.backend || null,
      gpuProbe: this.gpuSupport?.reason || null,
      elapsedSeconds: this.activationStartedAt === null ? null : Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000)),
      errorName: error?.name || 'Error',
      outcome: cancelled ? 'cancelled' : 'failed',
    };
    this.activationStartedAt = null;
    await this.writeActivationDiagnostic(this.activationDiagnostic, { force: true });
    if (cancelled) await remove('settings', 'activation-failed').catch(() => {});
    else await write('settings', { id: 'activation-failed', value: { modelId: id, at: Date.now() } }).catch(() => {});
  }
  getRuntime() {
    if (!this.runtime) {
      const vault = new ModelVault();
      this.modelVault = vault;
      vault.onProgress = progress => this.notify('loading', { phase: 'storage', ...progress });
      this.runtime = new Wllama({ default: asset('runtime/wllama.wasm') }, { cacheManager: new CacheManager([vault]), logger: { log() {}, debug() {}, info() {}, warn: console.warn, error: console.error } });
      this.runtime.setCompat({ wasm: asset('runtime/compat/wllama.wasm'), worker: asset('runtime/compat/wllama.js') });
    }
    return this.runtime;
  }
  async installed() {
    const manifests = (await readAll('settings')).filter(s => s.id.startsWith('model:'));
    const cache = this.getRuntime().cacheManager;
    const valid = [];
    for (const m of MODELS) {
      const manifest = manifests.find(s => s.id === `model:${m.id}`);
      if (manifest?.sha256 !== m.sha256) continue;
      const size = await cache.getSize(await cache.getNameFromURL(m.url));
      if (size === m.bytes) valid.push(m.id);
    }
    return valid;
  }
  async retiredBytes() {
    const cache = this.getRuntime().cacheManager;
    const names = new Set(await Promise.all(RETIRED_MODELS.map(m => cache.getNameFromURL(m.url))));
    return (await cache.list()).filter(e => names.has(e.name)).reduce((sum, e) => sum + Math.max(0, e.size), 0);
  }
  async downloadedBytes(id) {
    const model = MODELS.find(m => m.id === id);
    if (!model) return 0;
    const key = await this.getRuntime().cacheManager.getNameFromURL(model.url);
    const file = await this.downloadVault.get('files', key);
    if (file?.diskRevision) {
      const size = await this.getRuntime().cacheManager.getSize(key).catch(() => -1);
      return size === model.bytes ? size : 0;
    }
    return file?.revision === model.sha256 && file.total === model.bytes && Number.isSafeInteger(file.size) && file.size > 0 && file.size <= model.bytes ? file.size : 0;
  }
  async clearRetired() {
    if (this.loading || this.generating) throw Error('Espera a que termine la operación actual.');
    for (const model of RETIRED_MODELS) {
      await this.getRuntime().cacheManager.delete(model.url);
      await remove('settings', `model:${model.id}`);
    }
  }
  async releaseForNavigation() {
    if (!this.modelId || !this.runtime || this.loading || this.generating) return false;
    const runtime = this.runtime;
    this.runtime = null;
    this.needsReload = true;
    this.notify('idle');
    try { await runtime.exit(); } catch {}
    return true;
  }
  async install(id, signal) {
    if (this.loading || this.generating) throw Error('Espera a que termine la operación actual.');
    const model = MODELS.find(m => m.id === id);
    if (!model) throw Error('Modelo desconocido.');
    const operation = this.installModel(model, signal);
    this.loading = operation;
    try { await operation; } finally { this.loading = null; }
  }
  async installModel(model, signal) {
    const cache = this.getRuntime().cacheManager;
    try {
      if (!(await this.installed()).includes(model.id)) {
        const key = await cache.getNameFromURL(model.url);
        const existingSize = await cache.getSize(key);
        if (existingSize !== model.bytes) {
          const savedFile = await this.downloadVault.get('files', key).catch(() => null);
          if (savedFile?.diskRevision) await cache.delete(model.url);
          if (!navigator.onLine) throw Error('No hay conexión. El progreso guardado se conserva; conéctate y pulsa Continuar descarga.');
          await navigator.storage?.persist?.().catch(() => false);
          this.notify('downloading', { model: model.id, loaded: await this.downloadedBytes(model.id), total: model.bytes });
          let lastProgress = -Infinity, lastCommitted = -1;
          await downloadResumable(model, key, {
            signal, vault: this.downloadVault,
            onProgress: (loaded, transfer = {}) => {
              const now = performance.now();
              if (now - lastProgress < 150 && loaded === lastCommitted && loaded !== model.bytes) return;
              lastProgress = now;
              lastCommitted = loaded;
              this.notify('downloading', { model: model.id, loaded, total: model.bytes, ...transfer });
            },
          });
        }
        this.notify('verifying', { model: model.id });
        const blocks = async () => {
          const local = await this.downloadVault.get('files', key);
          const stream = local?.complete && !local.diskRevision
            ? this.downloadVault.blocks(key)
            : (await cache.open(model.url))?.stream();
          if (!stream) throw Error('La descarga está incompleta. El progreso guardado se conserva.');
          return stream;
        };
        try {
          await verifyModelWithRetry(blocks, model, {
            signal,
            onProgress: loaded => this.notify('verifying', { model: model.id, loaded, total: model.bytes }),
            onRetry: () => this.notify('verifying', { model: model.id, loaded: 0, total: model.bytes, message: 'Repitiendo la verificación local; no se volverá a descargar el archivo.' }),
          });
        } catch (error) {
          if (error.code === 'MODEL_HASH_MISMATCH' || error.message === 'La verificación del modelo falló. Vuelve a descargarlo.') await cache.delete(model.url);
          throw error;
        }
        await write('settings', { id: `model:${model.id}`, sha256: model.sha256, at: Date.now() });
      }
      signal?.throwIfAborted();
      await this.activateModel(model.id, { signal });
    } catch (e) {
      if (!this.runtime?.isModelLoaded()) {
        this.modelId = null; this.needsReload = false;
        this.activationError = e?.name === 'AbortError'
          ? 'La activación se pausó. El modelo descargado se conserva; vuelve a abrir Guardián para intentarlo de nuevo.'
          : 'El modelo no está activo. Abre Descargas y pulsa Activar; el contenido guardado se conserva.';
        if (e?.name === 'AbortError' && this.activationStartedAt === null) await remove('settings', 'activation-failed').catch(() => {});
      }
      const error = e?.name === 'AbortError' ? e : Object.assign(new Error(installationError(e), { cause: e }), { name: e?.name || 'Error' });
      this.notify(this.runtime?.isModelLoaded() ? 'ready' : 'error', { message: error.name === 'AbortError' ? 'Operación pausada. El contenido guardado se conserva.' : error.message }); throw error;
    }
  }
  async activate(id, { signal } = {}) {
    if (this.loading || this.generating) throw Error('Espera a que termine la operación actual.');
    this.loading = this.activateModel(id, { signal });
    try { await this.loading; }
    catch (error) {
      this.modelId = null; this.needsReload = false;
      this.activationError = error?.name === 'AbortError'
        ? 'La activación se pausó. El modelo descargado se conserva; vuelve a abrir Guardián para intentarlo de nuevo.'
        : 'El modelo no está activo. Abre Descargas y pulsa Activar; el contenido guardado se conserva.';
      this.notify('error', { message: this.activationError }); throw error;
    }
    finally { this.loading = null; }
  }
  async activateModel(id, { signal } = {}) {
    signal?.throwIfAborted();
    const releaseWakeLock = await acquireScreenWakeLock();
    try { return await this.activateModelWithWakeLock(id, { signal }); }
    catch (error) {
      if (this.activationStartedAt !== null) await this.recordActivationFailure(id, error);
      throw error;
    }
    finally { await releaseWakeLock(); }
  }
  async activateModelWithWakeLock(id, { signal } = {}) {
    const heartbeat = setInterval(() => {
      if (this.activationStartedAt === null) return;
      const elapsedSeconds = Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000));
      if (this.activationDiagnostic) {
        this.activationDiagnostic = { ...this.activationDiagnostic, elapsedSeconds };
        this.writeActivationDiagnostic(this.activationDiagnostic);
      }
      this.notify('loading', { ...(this.activationHeartbeatDetail || { model: id, phase: 'storage' }), elapsedSeconds });
    }, 1000);
    try { return await this.activateModelProcess(id, { signal }); }
    finally { clearInterval(heartbeat); this.activationHeartbeatDetail = null; }
  }
  async activateModelProcess(id, { signal } = {}) {
    signal?.throwIfAborted();
    if (this.modelId === id && this.runtime?.isModelLoaded()) { this.notify('ready'); return; }
    const model = MODELS.find(m => m.id === id);
    if (!model || !(await this.installed()).includes(id)) throw Error('El modelo no está instalado completo.');
    this.activationError = null;
    this.activationStartedAt = performance.now();
    await remove('settings', 'activation-failed').catch(() => {});
    await remove('settings', 'activation-diagnostic').catch(() => {});
    this.activationDiagnostic = { modelBytes: model.bytes, stage: 'opening-local-model', backend: null, gpuProbe: null, outcome: 'running', startedAt: new Date().toISOString() };
    this.writeActivationDiagnostic(this.activationDiagnostic, { force: true });
    this.activationHeartbeatDetail = { model: id, phase: 'storage', elapsedSeconds: 0 };
    this.notify('loading', this.activationHeartbeatDetail);
    const runtime = this.getRuntime();
    const storageVault = this.modelVault;
    const cancelPreparation = () => storageVault?.cancelPreparation?.(signal?.reason);
    signal?.addEventListener('abort', cancelPreparation, { once: true });
    let blob;
    try {
      blob = await withDeadline(() => runtime.cacheManager.open(model.url), 300000, 'El almacenamiento no respondio. La descarga se conserva.', signal);
    } catch (error) { storageVault?.cancelPreparation?.(error); throw error; }
    finally { signal?.removeEventListener('abort', cancelPreparation); }
    this.activationDiagnostic = { ...this.activationDiagnostic, stage: 'preparing-model' };
    this.activationHeartbeatDetail = { model: id, phase: 'preparing', elapsedSeconds: Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000)) };
    this.writeActivationDiagnostic(this.activationDiagnostic, { force: true });
    this.notify('loading', this.activationHeartbeatDetail);
    const modelFiles = runtime.getWorkerResources().compat
      ? await withDeadline(() => prepareModelShards(blob, model, { signal }), 30000, 'No se pudo preparar el modelo compatible. La descarga se conserva.', signal)
      : [blob];
    await runtime.exit();
    this.modelId = null;
    this.activationDiagnostic = { ...this.activationDiagnostic, stage: 'checking-backend' };
    this.activationHeartbeatDetail = { model: id, phase: 'checking', elapsedSeconds: Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000)) };
    this.writeActivationDiagnostic(this.activationDiagnostic, { force: true });
    this.notify('loading', this.activationHeartbeatDetail);
    const coolingDown = this.preferCPU || gpuCoolingDown(this.gpuBackoffStorage(), id);
    this.gpuSupport = coolingDown ? { usable: false, reason: 'cooldown' } : await probeGpu(navigator.gpu);
    const gpuAvailable = this.gpuSupport.usable;
    this.backend = gpuAvailable ? 'gpu' : 'cpu';
    const params = { n_ctx: 8192, n_batch: 128, n_ubatch: 64, n_threads: runtimeThreads(crossOriginIsolated, navigator.hardwareConcurrency), n_parallel: 1, flash_attn: true, cache_type_k: 'q8_0', cache_type_v: 'q8_0', jinja: true, ctx_shift: false, default_template_kwargs: { enable_thinking: false }, n_gpu_layers: gpuAvailable ? 99 : 0 };
    const timeouts = activationTimeouts({ userAgent: navigator.userAgent, platform: navigator.platform, maxTouchPoints: navigator.maxTouchPoints });
    try {
      await loadWithFallback(() => { this.runtime = null; return this.getRuntime(); }, modelFiles, params, {
        signal,
        ...timeouts,
        onProgress: progress => {
          const stage = `loading-${progress.backend}`;
          const stageChanged = this.activationDiagnostic?.stage !== stage;
          this.activationDiagnostic = { ...this.activationDiagnostic, stage, backend: progress.backend,
            elapsedSeconds: this.activationStartedAt === null ? null : Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000)),
            attemptElapsedSeconds: progress.elapsedSeconds, deadlineSeconds: progress.deadlineSeconds };
          this.writeActivationDiagnostic(this.activationDiagnostic, { force: stageChanged });
          this.notify('loading', { model: id, phase: 'runtime', backend: progress.backend,
            elapsedSeconds: this.activationDiagnostic.elapsedSeconds, attemptElapsedSeconds: progress.elapsedSeconds,
            deadlineSeconds: progress.deadlineSeconds });
        },
        onFallback: () => { this.backend = 'cpu'; this.activationDiagnostic = { ...this.activationDiagnostic, stage: 'loading-cpu', backend: 'cpu' }; this.writeActivationDiagnostic(this.activationDiagnostic, { force: true }); this.rememberGpuFailure(id); this.notify('loading', { model: id, message: 'La aceleración gráfica no respondió. Probando con CPU; no se descargará de nuevo.' }); },
      });
    } catch (error) {
      this.runtime = null;
      this.modelId = null;
      this.needsReload = false;
      this.activationError = 'El modelo está descargado pero no activo. Abre Descargas y pulsa Activar para reintentarlo.';
      throw error;
    }
    this.modelId = id;
    this.needsReload = false;
    this.activationDiagnostic = { ...this.activationDiagnostic, stage: 'saving-active-state' };
    this.activationHeartbeatDetail = { model: id, phase: 'saving', elapsedSeconds: Math.max(0, Math.round((performance.now() - this.activationStartedAt) / 1000)) };
    await this.writeActivationDiagnostic(this.activationDiagnostic, { force: true });
    this.notify('loading', this.activationHeartbeatDetail);
    await write('settings', { id: 'active-model', value: id });
    await remove('settings', 'activation-failed');
    await this.writeActivationDiagnostic(this.activationDiagnostic);
    await remove('settings', 'activation-diagnostic');
    this.activationDiagnostic = null;
    this.activationStartedAt = null;
    this.notify('ready', { model: id });
  }
  async deleteModel(id) {
    if (this.loading || this.generating) throw Error('Espera a que termine la operación actual.');
    const model = MODELS.find(m => m.id === id);
    if (this.modelId === id) { await this.runtime?.exit(); this.modelId = null; this.needsReload = false; this.notify('idle'); }
    await this.getRuntime().cacheManager.delete(model.url);
    await remove('settings', `model:${id}`);
  }
  async answer(thread, index, { signal, onToken = () => {}, onProgress = () => {}, voice = false, note = '' } = {}) {
    if (this.generating || this.loading) throw Error('Ya hay una operación en curso.');
    signal?.throwIfAborted();
    const query = thread.messages.at(-1)?.content || '';
    let previousResult;
    const previousUser = thread.messages.at(-3), previousAssistant = thread.messages.at(-2);
    const previousRequest = previousAssistant?.calculationRequest || (previousUser?.role === 'user' ? mathRequest(previousUser.content) : null);
    const exactArithmeticOutput = /^[\d.+*/^()\s-]+=\s*[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(previousAssistant?.content || '');
    if (previousUser?.role === 'user' && previousAssistant?.role === 'assistant' && previousAssistant.mode === 'calculation' && (previousRequest?.operation === 'evaluate' || exactArithmeticOutput)) {
      const result = previousAssistant.content.match(/=\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)\s*$/i);
      const value = result ? Number(result[1]) : NaN;
      if (Number.isFinite(value)) previousResult = value;
    }
    const math = calculate(query);
    if (math) return { content: math, mode: 'calculation', calculationRequest: { operation: 'evaluate' }, sources: [] };
    this.generating = true;
    try {
      const exact = await calculateExtended(query, signal, { previousResult });
      if (exact) return { content: exact, mode: 'calculation', calculationRequest: mathRequest(query, { previousResult }), sources: [] };
    } finally { this.generating = false; }
    signal?.throwIfAborted();
    // A forced stop unloads only RAM, not the verified model in local storage.
    if (this.modelId && this.needsReload) await this.activate(this.modelId, { signal });
    signal?.throwIfAborted();
    const retrievalMessages = normalizeConversationForModel(thread.messages);
    const hits = isPersonalFactRecallQuestion(query) ? [] : index.search(retrievalQuery(retrievalMessages), 2);
    if (!this.modelId || !this.runtime?.isModelLoaded()) return { ...offlineFallback(query, hits), sources: hits.map(d => d.source) };
    this.generating = true;
    this.notify('generating');
    const messages = addSpeakerPerspectiveHint(addReplyLanguageHint(normalizeConversationForModel(formatConversation(buildMessages(thread, hits, { voice, note })))));
    let content = '', finishReason = '', tokens = 0, firstTokenMilliseconds = null, timings = null;
    const start = performance.now();
    try {
      await completeWithRecovery(this.runtime, { messages, max_tokens: responseTokenLimit(query, { voice }), temperature: 0.7, top_p: 0.8, top_k: 20, min_p: 0, repeat_penalty: 1, chat_template_kwargs: { enable_thinking: false }, cache_prompt: true, return_progress: true }, chunk => {
        if (chunk.timings) timings = chunk.timings;
        const progress = chunk.prompt_progress;
        if (!content && Number.isFinite(progress?.processed) && Number.isFinite(progress.total) && progress.total > 0 && progress.processed >= 0) {
          onProgress({ processed: Math.min(progress.processed, progress.total), total: progress.total });
        }
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta && firstTokenMilliseconds === null) firstTokenMilliseconds = Math.round(performance.now() - start);
        content += delta;
        if (delta) tokens++;
        if (chunk.choices?.[0]?.finish_reason) finishReason = chunk.choices[0].finish_reason;
        if (delta) onToken(cleanAnswer(content));
      }, {
        signal, backend: this.backend,
        onReset: () => { this.runtime = null; this.needsReload = true; },
        recover: async () => {
          this.rememberGpuFailure(this.modelId);
          this.notify('loading', { message: 'El motor gráfico dejó de responder. Recuperando la conversación con CPU…' });
          await this.activateModel(this.modelId, { signal });
          this.notify('generating');
          return this.runtime;
        },
      });
      content = cleanAnswer(content);
      if (!content) throw Error('El modelo no produjo texto. Inténtalo de nuevo.');
      return { content, mode: 'model', model: this.modelId, sources: [...new Set(hits.map(d => d.source))], truncated: finishReason === 'length', milliseconds: Math.round(performance.now() - start), firstTokenMilliseconds, tokens, backend: this.backend, gpuSupport: this.gpuSupport?.reason, timings };
    } finally { this.generating = false; this.notify('ready', { model: this.modelId }); }
  }
}
