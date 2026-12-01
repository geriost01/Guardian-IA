import { test, expect } from '@playwright/test';
import { build } from 'esbuild';

const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
import { LocalEngine } from './src/engine.js';
window.checkBackend = async (supported = true) => {
  const calls = [];
  let adapters = 0;
  Object.defineProperty(navigator, 'gpu', { configurable: true, value: {
    requestAdapter: async () => { adapters++; return { features: new Set(supported ? ['shader-f16'] : []) }; }
  } });
  const engine = new LocalEngine();
  engine.installed = async () => ['qwen3-4b'];
  engine.getRuntime = () => engine.runtime ||= {
    getWorkerResources: () => ({ compat: false }),
    cacheManager: { open: async () => new Blob(['test fixture, not a model']) },
    exit: async () => {}, isModelLoaded: () => false,
    loadModel: async (blobs, params) => {
      window.lastLoadParams = params;
      calls.push(params.n_gpu_layers);
      if (params.n_gpu_layers) throw Error('simulated GPU failure');
    }
  };
  await engine.activate('qwen3-4b');
  return { calls, adapters, backend: engine.backend, model: engine.modelId };
};
window.checkCancelledReload = async () => {
  const controller = new AbortController();
  let exits = 0, cancel = true;
  Object.defineProperty(navigator, 'gpu', { configurable: true, value: null });
  const engine = new LocalEngine();
  engine.installed = async () => ['qwen3-4b'];
  engine.modelId = 'qwen3-4b'; engine.needsReload = true;
  engine.getRuntime = () => engine.runtime ||= {
    getWorkerResources: () => ({ compat: false }),
    cacheManager: { open: async () => new Blob(['fixture']) },
    exit: async () => { exits++; }, isModelLoaded: () => false,
    loadModel: async () => { if (cancel) { controller.abort(); await new Promise(() => {}); } },
  };
  let error;
  try { await engine.activate('qwen3-4b', { signal: controller.signal }); }
  catch (e) { error = e.name; }
  const cancelled = { error, model: engine.modelId, reload: engine.needsReload, loading: engine.loading, exits };
  const fallback = await engine.answer({ messages: [{ role: 'user', content: 'Hola' }] }, { search: () => [] });
  cancelled.answerMode = fallback.mode;
  cancel = false;
  await engine.activate('qwen3-4b');
  return { cancelled, restored: { model: engine.modelId, reload: engine.needsReload, status: engine.status } };
};
window.checkMobileLoadDeadline = async () => {
  const oldUserAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
  const oldSetTimeout = window.setTimeout;
  const deadlines = [];
  const controller = new AbortController();
  let signalLoadStarted;
  const loadStarted = new Promise(resolve => { signalLoadStarted = resolve; });
  const progressUpdates = [];
  Object.defineProperty(navigator, 'userAgent', { configurable: true, value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 Version/27.0 Mobile Safari/604.1' });
  window.setTimeout = (fn, milliseconds, ...args) => { deadlines.push(milliseconds); return oldSetTimeout(fn, milliseconds, ...args); };
  const engine = new LocalEngine();
  engine.preferCPU = true;
  engine.addEventListener('state', ({ detail }) => { if (detail.phase === 'runtime') progressUpdates.push(detail); });
  engine.installed = async () => ['qwen3-4b'];
  engine.getRuntime = () => engine.runtime ||= {
    getWorkerResources: () => ({ compat: false }),
    cacheManager: { open: async () => new Blob(['fixture']) },
    exit: async () => {},
    loadModel: () => { signalLoadStarted(); return new Promise(() => {}); },
  };
  try {
    const pending = engine.activate('qwen3-4b', { signal: controller.signal }).then(() => 'ready', error => error.name);
    await loadStarted;
    const hasTwelveMinuteCpuDeadline = deadlines.includes(720000);
    await new Promise(resolve => setTimeout(resolve, 1100));
    const heartbeatAdvances = progressUpdates.some(progress => progress.elapsedSeconds >= 1 && progress.attemptElapsedSeconds >= 1);
    controller.abort();
    const outcome = await pending;
    return { hasTwelveMinuteCpuDeadline, outcome, heartbeatAdvances };
  } finally {
    window.setTimeout = oldSetTimeout;
    if (oldUserAgent) Object.defineProperty(navigator, 'userAgent', oldUserAgent);
    else delete navigator.userAgent;
  }
};
window.checkConversationRoles = async voice => {
  const engine = new LocalEngine();
  engine.modelId = 'qwen3-4b';
  let captured;
  engine.runtime = {
    isModelLoaded: () => true,
    createChatCompletion: async function* (options) {
      captured = options;
      yield { choices: [{ delta: { content: 'Iris repara radios.' } }] };
      yield { choices: [{ delta: {}, finish_reason: 'stop' }] };
    },
  };
  const messages = [
    {role:'user',content:'Soy Iris y reparo radios.'},
    {role:'assistant',content:'Entendido.'},
    {role:'user',content:'Escribe por Omar: yo vendo pan.'},
    {role:'assistant',content:'Yo vendo pan.'},
    {role:'user',content:'¿Quién repara radios?'},
  ];
  const result = await engine.answer({messages}, {search:()=>[]}, {voice});
  return {messages:captured.messages, temperature:captured.temperature, top_p:captured.top_p, original:messages, answer:result.content, mode:result.mode};
};` }, bundle: true, format: 'esm', write: false, platform: 'browser' });

test('chat and voice deliver distinct user and assistant roles to the inference boundary', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  for (const voice of [false, true]) {
    const result = await page.evaluate(async voice => {
      await import('/backend-fixture.js');
      return window.checkConversationRoles(voice);
    }, voice);
    expect(result.temperature).toBe(0.7);
      expect(result.top_p).toBe(0.8);
      expect(result.messages[0].role).toBe('system');
    expect(result.messages.slice(1)).toEqual(result.original);
    expect(result.messages[4]).toEqual({role:'assistant',content:'Yo vendo pan.'});
    expect(result.mode).toBe('model');
    expect(result.answer).toBe('Iris repara radios.');
  }
});

test('GPU failure falls back once and a real page reload preserves CPU cooldown', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  const run = () => page.evaluate(async () => { await import('/backend-fixture.js'); return window.checkBackend(); });
  expect(await run()).toEqual({ calls: [99, 0], adapters: 1, backend: 'cpu', model: 'qwen3-4b' });
  await page.reload();
  expect(await run()).toEqual({ calls: [0], adapters: 0, backend: 'cpu', model: 'qwen3-4b' });
});

test('an incompatible adapter goes straight to CPU without a failing GPU load', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  expect(await page.evaluate(async () => {
    await import('/backend-fixture.js');
    return window.checkBackend(false);
  })).toEqual({ calls: [0], adapters: 1, backend: 'cpu', model: 'qwen3-4b' });
});

test('cancelled reload keeps the model retryable and chat uses offline fallback until activation', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  expect(await page.evaluate(async () => {
    await import('/backend-fixture.js');
    return window.checkCancelledReload();
  })).toEqual({
    cancelled: { error: 'AbortError', model: null, reload: false, loading: null, exits: 2, answerMode: 'unavailable' },
    restored: { model: 'qwen3-4b', reload: false, status: 'ready' },
  });
});

test('iPhone CPU activation receives the longer startup deadline and remains cancellable', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  expect(await page.evaluate(async () => { await import('/backend-fixture.js'); return window.checkMobileLoadDeadline(); }))
    .toEqual({ hasTwelveMinuteCpuDeadline: true, outcome: 'AbortError', heartbeatAdvances: true });
});

test('engine passes the bounded worker count without reducing context or precision', async ({ page }) => {
  await page.route('**/backend-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Backend fixture</title>' }));
  await page.route('**/backend-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/backend-fixture.html');
  for (const [cores, threads] of [[12, 6], [6, 4], [2, 2]]) {
    const result = await page.evaluate(async cores => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: cores });
      await import('/backend-fixture.js');
      await window.checkBackend(false);
      const { n_threads, n_ctx, n_batch, n_ubatch, cache_type_k, cache_type_v } = window.lastLoadParams;
      return { isolated: crossOriginIsolated, n_threads, n_ctx, n_batch, n_ubatch, cache_type_k, cache_type_v };
    }, cores);
    expect(result).toEqual({ isolated: result.isolated, n_threads: result.isolated ? threads : 1,
      n_ctx: 8192, n_batch: 128, n_ubatch: 64, cache_type_k: 'q8_0', cache_type_v: 'q8_0' });
  }
});
