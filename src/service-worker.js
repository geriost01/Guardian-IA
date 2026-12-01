const CACHE = 'guardian-shell-v2-__VERSION__';
const CORE = __CORE__;
const LAZY_CACHE = 'guardian-runtime-v1';
const LAZY = __LAZY__;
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
