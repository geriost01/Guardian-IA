const CACHE = 'guardian-shell-v2-c41e36c9840a';
const CORE = ["assets/chunk-7Z3NXVIM.js","assets/chunk-C34SKDHT.js","assets/chunk-HSO3QVQP.js","assets/chunk-IYWUY3VA.js","assets/chunk-UMZV3JD3.js","assets/main.js","assets/math-worker.js","assets/speech-worker.js","assets/style.css","assets/vault-worker.js","icon-192.png","icon-512.png","index.html","knowledge/base.json","knowledge/catalog.json","manifest.json"];
const LAZY_CACHE = 'guardian-runtime-v1';
const LAZY = [{"path":"runtime/compat/wllama.js","revision":"97f88f7bf26b17ea"},{"path":"runtime/compat/wllama.wasm","revision":"3c447fe82f5376b1"},{"path":"runtime/model-headers.bin","revision":"a265d41540f468d9"},{"path":"runtime/ocr/spa.traineddata.gz","revision":"bd43c7cbe66a5afb"},{"path":"runtime/ocr/tesseract-core-simd-lstm.wasm","revision":"34e8d50cac216427"},{"path":"runtime/ocr/tesseract-core-simd-lstm.wasm.js","revision":"c58b46a4c796c0b8"},{"path":"runtime/ocr/worker.min.js","revision":"576b7df7e3393e13"},{"path":"runtime/ort/ort-wasm-simd-threaded.jsep.mjs","revision":"08fb86ec433c78bf"},{"path":"runtime/ort/ort-wasm-simd-threaded.jsep.wasm","revision":"c46655e8a94afc45"},{"path":"runtime/ort/ort-wasm-simd-threaded.mjs","revision":"43c25054b6b9ac00"},{"path":"runtime/ort/ort-wasm-simd-threaded.wasm","revision":"f061472c6e77d6d5"},{"path":"runtime/pdf.worker.min.mjs","revision":"b4c8353ded0d88d2"},{"path":"runtime/wllama.wasm","revision":"6ca9fdd1b6c03206"}];
const url = p => new URL(p, self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Limit parallelism: Safari needs memory for the large WebAssembly responses.
    for (const file of CORE) {
      const response = await fetch(new Request(url(file), { cache: 'reload' }));
      if (!response.ok) throw Error(`Incomplete shell: ${file}`);
      // Static hosts may redirect index.html to /. A redirected response cannot
      // satisfy every offline navigation request, so cache a clean shell response.
      const cached = response.redirected
        ? new Response(await response.arrayBuffer(), { status: response.status, headers: response.headers })
        : response;
      await cache.put(url(file), cached);
    }
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') { self.skipWaiting(); return; }
  if (event.data?.type === 'GET_SHELL_STATUS') {
    event.ports?.[0]?.postMessage({ version: CACHE.slice('guardian-shell-v2-'.length), core: CORE });
  }
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const oldShells = (await caches.keys()).filter(key => key.startsWith('guardian-shell-v2-') && key !== CACHE);
    const runtimeCache = await caches.open(LAZY_CACHE);
    for (const asset of LAZY) {
      const versionedKey = new Request(`${url(asset.path)}?guardian-revision=${asset.revision}`);
      if (await runtimeCache.match(versionedKey)) continue;
      for (const name of oldShells) {
        const previous = await (await caches.open(name)).match(url(asset.path));
        if (previous) {
          await runtimeCache.put(url(asset.path), previous);
          break;
        }
      }
    }
    // Keep large runtime files separately so interface updates can replace the shell cheaply.
    for (const key of oldShells) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const requested = new URL(event.request.url);
  if (requested.origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(url('index.html'))) || fetch(event.request))());
  } else if (CORE.some(p => url(p) === requested.href)) {
    event.respondWith((async () => (await (await caches.open(CACHE)).match(event.request)) || fetch(event.request))());
  } else {
    const asset = LAZY.find(item => url(item.path) === requested.href);
    if (asset) event.respondWith((async () => {
      const cache = await caches.open(LAZY_CACHE);
      const currentKey = new Request(`${url(asset.path)}?guardian-revision=${asset.revision}`);
      const current = await cache.match(currentKey);
      if (current) return current;
      try {
        const response = await fetch(new Request(event.request, { cache: 'reload' }));
        if (response.ok) await cache.put(currentKey, response.clone()).catch(() => {});
        return response;
      } catch (error) {
        const previous = await cache.match(url(asset.path));
        if (previous) return previous;
        throw error;
      }
    })());
  }
});
