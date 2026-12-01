import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { createHash } from 'node:crypto';

const bytes = Buffer.alloc(16384, 42);
const hash = createHash('sha256').update(bytes).digest('hex');
const url = 'https://huggingface.co/guardian-storage-fixture.bin';
const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
import { LocalEngine } from './src/engine.js';
import { MODELS } from './src/catalog.js';
import { downloadResumable } from './src/resumable-download.js';
import { BlobVault } from './src/blob-vault.js';
import { ModelVault } from './src/vault.js';
import { verifyModel } from './src/verify-model.js';
window.resumeFixture = {downloadResumable, BlobVault, ModelVault, verifyModel};
window.storageFixture = async (url, bytes, sha256) => {
  Object.assign(MODELS[0], { url, bytes, sha256, resumeResolver: '', parallelRanges: 1 });
  const engine = new LocalEngine();
  // Test download and integrity only, never represent these bytes as an AI model.
  engine.activateModel = async () => { engine.fixtureActivated = true; };
  return window.fixtureEngine = engine;
};` }, bundle: true, format: 'esm', write: false, platform: 'browser' });

test.beforeEach(async ({ page }) => {
  // Isolate download fixtures from service-worker request routing, which differs in WebKit.
  await page.route('**/storage-fixture.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Storage fixture</title>' }));
});

test('model reads preserve every byte and reject missing or mismatched blocks', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType:'text/javascript', body:bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const vault = new window.resumeFixture.BlobVault(), key = 'batch-read';
    for (let i = 0; i < 19; i++) await vault.put('chunks', [key, i], new Uint8Array([i, 255-i]).buffer);
    const file = { key, complete:true, count:19, size:38 };
    await vault.put('files', key, file);
    const bytes = [...new Uint8Array(await (await vault.read(key)).arrayBuffer())];
    await vault.put('files', key, { ...file, size:39 });
    const wrongSize = await vault.read(key);
    await vault.put('files', key, file);
    const db = await vault.db();
    await new Promise((resolve,reject) => {
      const tx=db.transaction('chunks','readwrite');
      tx.objectStore('chunks').delete([key,8]);
      tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
    });
    const missing = await vault.read(key);
    await vault.put('files', key, { ...file, complete:false });
    return { bytes, wrongSize, missing, incomplete:await vault.read(key) };
  });
  expect(result).toEqual({ bytes:Array.from({length:19},(_,i)=>[i,255-i]).flat(), wrongSize:null, missing:null, incomplete:null });
});

test('WebKit stores and verifies a multi-block model stream with irregular network chunks', async ({ page }) => {
  const size = 24 * 1024 * 1024 + 12345;
  const expected = Buffer.allocUnsafe(size);
  for (let i = 0; i < size; i++) expected[i] = (i * 31 + (i >>> 8) * 17 + (i >>> 16) * 13 + 7) & 255;
  const sha256 = createHash('sha256').update(expected).digest('hex');
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType:'text/javascript', body:bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ size, sha256 }) => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault, verifyModel } = window.resumeFixture;
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) bytes[i] = (i * 31 + (i >>> 8) * 17 + (i >>> 16) * 13 + 7) & 255;
    const chunkSizes = [2_100_123, 6_300_007, 1_234_567, 4_194_301, 7_777_777, 3_333_333];
    let offset = 0, turn = 0;
    const stream = new ReadableStream({ pull(controller) {
      if (offset === size) { controller.close(); return; }
      const end = Math.min(size, offset + chunkSizes[turn++ % chunkSizes.length]);
      controller.enqueue(bytes.slice(offset, end));
      offset = end;
    } });
    const model = { url:'/irregular-large-model.bin', bytes:size, sha256 };
    const vault = new BlobVault();
    await downloadResumable(model, 'irregular-large-model', { vault, fetcher:async () => new Response(stream) });
    const file = await vault.get('files', 'irregular-large-model');
    await verifyModel(vault.blocks('irregular-large-model'), model);
    return { size:file.size, blocks:file.count, complete:file.complete, expectedBlocks:Math.ceil(size / (4 * 1024 * 1024)) };
  }, { size, sha256 });
  expect(result).toEqual({ size, blocks:Math.ceil(size / (4 * 1024 * 1024)), complete:true, expectedBlocks:Math.ceil(size / (4 * 1024 * 1024)) });
});

test('verified blocks become a disk-backed File and old blocks are released only after verification', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ hash, bytes }) => {
    await import('/storage-fixture.js');
    const { BlobVault, ModelVault } = window.resumeFixture;
    const blocks = new BlobVault(), key = 'disk-copy-fixture';
    await blocks.put('chunks', [key, 0], new Uint8Array(bytes).buffer);
    await blocks.put('files', key, { key, count: 1, size: bytes.length, complete: true, revision: hash });
    const vault = new ModelVault(), progress = [];
    vault.onProgress = value => progress.push(value.loaded);
    const file = await vault.read(key);
    const again = await vault.read(key);
    return { supported: !vault.fallbackOnly, file: file instanceof File, bytes: [...new Uint8Array(await file.arrayBuffer())], again: again.size,
      diskRevision: (await blocks.get('files', key)).diskRevision || null, released: !(await blocks.get('chunks', [key, 0])), progress };
  }, { hash, bytes: [...bytes] });
  expect(result).toEqual({ supported: result.supported, file: result.supported, bytes: [...bytes], again: bytes.length,
    diskRevision: result.supported ? hash : null, released: result.supported, progress: result.supported ? [bytes.length] : [] });
});

test('a failed disk copy cannot discard the original blocks or become installed', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async hash => {
    await import('/storage-fixture.js');
    const { BlobVault, ModelVault } = window.resumeFixture;
    const blocks = new BlobVault(), key = 'corrupt-disk-fixture';
    await blocks.put('chunks', [key, 0], new Uint8Array([1, 2, 3]).buffer);
    await blocks.put('files', key, { key, count: 1, size: 3, complete: true, revision: hash });
    let error;
    const vault = new ModelVault();
    try { await vault.read(key); } catch (e) { error = e.message; }
    if (vault.fallbackOnly) error = 'OPFS unavailable; original blocks retained';
    return { error, retained: !!(await blocks.get('chunks', [key, 0])), published: !!(await blocks.get('files', key)).diskRevision };
  }, hash);
  expect(['La verificación del modelo falló. Vuelve a descargarlo.', 'OPFS unavailable; original blocks retained']).toContain(result.error);
  expect(result).toMatchObject({ retained: true, published: false });
});

test('small quota estimate does not reject a write; incomplete download is replaced and verified', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.route(url, route => route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: bytes }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash);
    const cache = engine.getRuntime().cacheManager;
    await cache.write(await cache.getNameFromURL(url), new Blob(['partial']).stream(), { originalURL: url, originalSize: size, etag: hash });
    Object.defineProperty(navigator.storage, 'estimate', { configurable: true, value: async () => ({ quota: 1, usage: 1 }) });
    Object.defineProperty(navigator.storage, 'persist', { configurable: true, value: async () => false });
    await engine.install('qwen3-4b');
    return { size: (await cache.open(url)).size, installed: await engine.installed(), activated: engine.fixtureActivated };
  }, { url, size: bytes.length, hash });
  expect(result).toEqual({ size: bytes.length, installed: ['qwen3-4b'], activated: true });
});

test('a truncated download cannot become an installed model', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.route(url, route => route.fulfill({ headers: { 'access-control-allow-origin': '*' }, body: bytes.subarray(0, 16) }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash);
    let error;
    try { await engine.install('qwen3-4b'); } catch (e) { error = e.message; }
    return { error, stored: !!await engine.getRuntime().cacheManager.open(url), installed: await engine.installed() };
  }, { url, size: bytes.length, hash });
  expect(result.error).toContain('incompleta');
  expect(result.stored).toBe(false);
  expect(result.installed).toEqual([]);
});

test('WebKit repairs an evicted OPFS model instead of showing a false Activate state', async ({ page }) => {
  let requests = 0;
  await page.route(url, route => { requests++; return route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: bytes }); });
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash);
    const cache = engine.getRuntime().cacheManager;
    const key = await cache.getNameFromURL(url);
    engine.modelVault.fallbackOnly = false;
    engine.modelVault.directory = async () => { throw new DOMException('evicted', 'NotFoundError'); };
    await engine.downloadVault.put('files', key, { key, revision: hash, diskRevision: hash, total: size, size, count: 0, complete: true });
    const before = { installed: await engine.installed(), saved: await engine.downloadedBytes('qwen3-4b') };
    await engine.install('qwen3-4b');
    const savedFile = await engine.downloadVault.get('files', key);
    return { before, installed: await engine.installed(), saved: await engine.downloadedBytes('qwen3-4b'), complete: savedFile.complete,
      diskRevision: savedFile.diskRevision || null, activated: engine.fixtureActivated };
  }, { url, size: bytes.length, hash });
  expect(requests).toBe(1);
  expect(result).toEqual({ before: { installed: [], saved: 0 }, installed: ['qwen3-4b'], saved: bytes.length,
    complete: true, diskRevision: null, activated: true });
});

test('installation verifies stored blocks without opening a model-sized Blob', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.route(url, route => route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: bytes }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash);
    engine.getRuntime().cacheManager.open = () => { throw Error('Whole-model allocation forbidden during verification'); };
    await engine.install('qwen3-4b');
    return { installed: await engine.installed(), activated: engine.fixtureActivated };
  }, { url, size: bytes.length, hash });
  expect(result).toEqual({ installed: ['qwen3-4b'], activated: true });
});

test('a transient local hash mismatch rechecks saved blocks without downloading the model again', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  let requests = 0;
  await page.route(url, route => { requests++; return route.fulfill({ contentType:'application/octet-stream', headers:{'access-control-allow-origin':'*'}, body:bytes }); });
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash);
    const originalBlocks = engine.downloadVault.blocks.bind(engine.downloadVault);
    let blockReads = 0, retries = 0;
    engine.downloadVault.blocks = key => {
      blockReads++;
      if (blockReads !== 1) return originalBlocks(key);
      return (async function* () {
        for await (const block of originalBlocks(key)) {
          const corrupted = block.slice();
          corrupted[0] ^= 1;
          yield corrupted;
        }
      })();
    };
    engine.addEventListener('state', event => { if (event.detail.status === 'verifying' && event.detail.message?.includes('Repitiendo')) retries++; });
    await engine.install('qwen3-4b');
    return { installed: await engine.installed(), activated: engine.fixtureActivated, blockReads, retries,
      savedBytes: await engine.downloadedBytes('qwen3-4b') };
  }, { url, size:bytes.length, hash });
  expect(result).toEqual({ installed:['qwen3-4b'], activated:true, blockReads:2, retries:1, savedBytes:bytes.length });
  expect(requests).toBe(1);
});

test('interrupted verification resumes a complete download without fetching its bytes again', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  let requests = 0;
  await page.route(url, route => { requests++; return route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: bytes }); });
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const engine = await window.storageFixture(url, size, hash), controller = new AbortController();
    const pause = ({ detail }) => { if (detail.status === 'verifying' && detail.loaded > 0) controller.abort(); };
    engine.addEventListener('state', pause);
    let error;
    try { await engine.install('qwen3-4b', controller.signal); } catch (e) { error = e.name; }
    engine.removeEventListener('state', pause);
    const saved = await engine.downloadedBytes('qwen3-4b'), before = await engine.installed();
    await engine.install('qwen3-4b');
    return { error, saved, before, after: await engine.installed() };
  }, { url, size: bytes.length, hash });
  expect(result).toEqual({ error: 'AbortError', saved: bytes.length, before: [], after: ['qwen3-4b'] });
  expect(requests).toBe(1);
});

test('WebKit keeps a verified model after activation fails and retries from storage without downloading again', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  let requests = 0;
  await page.route(url, route => { requests++; return route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: bytes }); });
  await page.goto('/storage-fixture.html');
  const afterFailure = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const first = await window.storageFixture(url, size, hash);
    const firstCache = first.getRuntime().cacheManager;
    delete first.activateModel;
    let firstLoadAttempts = 0, firstLoaded = false;
    first.runtime = null;
    first.getRuntime = function () {
      if (!this.runtime) this.runtime = {
        cacheManager: firstCache,
        getWorkerResources: () => ({}),
        isModelLoaded: () => firstLoaded,
        async exit() { firstLoaded = false; },
        async loadModel() { firstLoadAttempts++; throw Error('CPU start failed once'); },
      };
      return this.runtime;
    };
    let firstError;
    try { await first.install('qwen3-4b'); } catch (error) { firstError = error.message; }
    return { firstError, installed: await first.installed(), bytes: await first.downloadedBytes('qwen3-4b'),
      modelId: first.modelId, loadAttempts: firstLoadAttempts, failedStage: first.activationDiagnostic?.stage };
  }, { url, size: bytes.length, hash });
  expect(afterFailure).toEqual({ firstError: 'CPU start failed once', installed: ['qwen3-4b'], bytes: bytes.length,
    modelId: null, loadAttempts: 1, failedStage: 'loading-cpu' });

  await page.reload();
  const retryResult = await page.evaluate(async ({ url, size, hash }) => {
    await import('/storage-fixture.js');
    const retry = await window.storageFixture(url, size, hash);
    const retryCache = retry.getRuntime().cacheManager;
    delete retry.activateModel;
    let loadAttempts = 0, loaded = false;
    retry.runtime = null;
    retry.getRuntime = function () {
      if (!this.runtime) this.runtime = {
        cacheManager: retryCache,
        getWorkerResources: () => ({}),
        isModelLoaded: () => loaded,
        async exit() { loaded = false; },
        async loadModel() { loadAttempts++; loaded = true; },
      };
      return this.runtime;
    };
    await retry.install('qwen3-4b');
    return { installed: await retry.installed(), activated: retry.runtime?.isModelLoaded(),
      modelId: retry.modelId, status: retry.status, loadAttempts };
  }, { url, size: bytes.length, hash });
  expect(retryResult).toEqual({ installed: ['qwen3-4b'], activated: true, modelId: 'qwen3-4b', status: 'ready', loadAttempts: 1 });
  expect(requests).toBe(1);
});

test('a closed Safari storage connection is reopened before reading its saved offset', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const vault = new window.resumeFixture.BlobVault();
    await vault.put('files', 'suspended', { size: 12345 });
    (await vault.db()).close();
    return await vault.get('files', 'suspended');
  });
  expect(result).toEqual({ size: 12345 });
});

test('resume refreshes a cached CDN redirect and writes only the confirmed remaining bytes', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault = new BlobVault(), model = { url: 'https://huggingface.co/binary', sha256: 'fresh-redirect', bytes: 8 };
    try { await downloadResumable(model, 'fresh', { vault, blockSize: 4, fetcher: async () => new Response(new Uint8Array([0,1,2,3])) }); } catch {}
    const requests = []; let cancelled = false;
    await downloadResumable(model, 'fresh', { vault, blockSize: 4, fetcher: async (url, options) => {
      requests.push({ url, range: options.headers.Range });
      return requests.length === 1
        ? new Response(new ReadableStream({ cancel() { cancelled = true; } }))
        : new Response(new Uint8Array([4,5,6,7]), { status: 206, headers: { 'content-range': 'bytes 4-7/8' } });
    }});
    return { requests, cancelled, bytes: [...new Uint8Array(await (await vault.read('fresh')).arrayBuffer())] };
  });
  expect(result.requests).toHaveLength(2);
  expect(result.requests[0]).toEqual({ url: 'https://huggingface.co/binary', range: 'bytes=4-' });
  expect(result.requests[1].url).toContain('guardian_resume=4-');
  expect(result.requests[1].range).toBe('bytes=4-');
  expect(result.cancelled).toBe(true);
  expect(result.bytes).toEqual([0,1,2,3,4,5,6,7]);
});

test('mobile reload resumes committed blocks and rejects wrong ranges', async ({ page }) => {
  await page.setViewportSize({width:430,height:932});
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const {downloadResumable}=window.resumeFixture;
    try { await downloadResumable({url:'/binary',sha256:'fixture',bytes:12},'resume',{blockSize:4,fetcher:async()=>new Response(new Uint8Array([0,1,2,3]))}); } catch {}
  });
  await page.reload();
  const result=await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const {downloadResumable,BlobVault}=window.resumeFixture;
    const vault=new BlobVault(); const model={url:'/binary',sha256:'fixture',bytes:12};
    let rejected=false;
    try {await downloadResumable(model,'resume',{vault,blockSize:4,fetcher:async()=>new Response(new Uint8Array(8),{status:206,headers:{'content-range':'bytes 0-7/12'}})});} catch {rejected=true;}
    let range;
    await downloadResumable(model,'resume',{vault,blockSize:4,fetcher:async(url,options)=>{range=options.headers.Range;return new Response(new Uint8Array([4,5,6,7,8,9,10,11]),{status:206,headers:{'content-range':'bytes 4-11/12'}});}});
    return {rejected,range,bytes:[...new Uint8Array(await (await vault.read('resume')).arrayBuffer())]};
  });
  expect(result).toEqual({rejected:true,range:'bytes=4-',bytes:[0,1,2,3,4,5,6,7,8,9,10,11]});
});

test('pausing a stalled stream releases the operation even when cancellation never settles', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault = new BlobVault(), model = { url:'/binary', sha256:'stall-fixture', bytes:12 };
    try { await downloadResumable(model, 'stall', { vault, blockSize:4, fetcher:async()=>new Response(new Uint8Array([0,1,2,3])) }); } catch {}
    const controller = new AbortController();
    const operation = downloadResumable(model, 'stall', { vault, blockSize:4, signal:controller.signal,
      fetcher:async()=>new Response(new ReadableStream({ cancel:()=>new Promise(()=>{}) }), {status:206,headers:{'content-range':'bytes 4-11/12'}}),
    }).then(()=>'completed', e=>e.name);
    setTimeout(()=>controller.abort(), 30);
    const outcome = await Promise.race([operation, new Promise(resolve=>setTimeout(()=>resolve('hung'), 600))]);
    if (outcome === 'hung') return {outcome};
    let range;
    await downloadResumable(model, 'stall', { vault, blockSize:4, fetcher:async(url, options)=>{
      range=options.headers.Range;
      return new Response(new Uint8Array([4,5,6,7,8,9,10,11]), {status:206,headers:{'content-range':'bytes 4-11/12'}});
    }});
    return {outcome,range,bytes:[...new Uint8Array(await (await vault.read('stall')).arrayBuffer())]};
  });
  expect(result).toEqual({outcome:'AbortError',range:'bytes=4-',bytes:[0,1,2,3,4,5,6,7,8,9,10,11]});
});

test('same-page resume survives a reader that rejects releaseLock while a read is pending', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault = new BlobVault(), model = { url:'/binary', sha256:'pending-reader', bytes:12 };
    try { await downloadResumable(model, 'pending-reader', { vault, blockSize:4,
      fetcher:async()=>new Response(new Uint8Array([0,1,2,3])) }); } catch {}
    let resetCount = 0;
    const reset = vault.resetConnection.bind(vault);
    vault.resetConnection = () => { resetCount++; return reset(); };
    const beforePause = resetCount;
    const controller = new AbortController();
    const paused = downloadResumable(model, 'pending-reader', { vault, blockSize:4, signal:controller.signal,
      fetcher:async()=>({ok:true,status:206,headers:new Headers({'content-range':'bytes 4-11/12'}),body:{getReader:()=>({
        read:()=>new Promise(()=>{}), cancel:()=>new Promise(()=>{}), releaseLock:()=>{throw new TypeError('Read is pending');},
      })}}),
    }).then(()=>'completed', e=>e.name);
    setTimeout(()=>controller.abort(), 30);
    const outcome = await Promise.race([paused, new Promise(resolve=>setTimeout(()=>resolve('hung'), 600))]);
    const resetAfterPause = resetCount > beforePause;
    let range;
    await downloadResumable(model, 'pending-reader', { vault, blockSize:4,
      fetcher:async(url, options)=>{
        range=options.headers.Range;
        return new Response(new Uint8Array([4,5,6,7,8,9,10,11]), {status:206,headers:{'content-range':'bytes 4-11/12'}});
      },
    });
    return {outcome,resetAfterPause,range,bytes:[...new Uint8Array(await (await vault.read('pending-reader')).arrayBuffer())]};
  });
  expect(result).toEqual({outcome:'AbortError',resetAfterPause:true,range:'bytes=4-',bytes:[0,1,2,3,4,5,6,7,8,9,10,11]});
});

test('silent fetches and reads time out without claiming completion', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault = new BlobVault(), results=[];
    for (const kind of ['fetch','read']) {
      const operation = downloadResumable({url:'/binary',sha256:'silent',bytes:12}, kind, {vault, blockSize:4, idleMs:40,
        fetcher:()=>kind==='fetch' ? new Promise(()=>{}) : Promise.resolve(new Response(new ReadableStream({cancel:()=>new Promise(()=>{})}))),
      }).then(()=>'completed',e=>e.name);
      const outcome = await Promise.race([operation,new Promise(resolve=>setTimeout(()=>resolve('hung'),600))]);
      results.push({kind,outcome,complete:(await vault.get('files',kind)).complete});
    }
    return results;
  });
  expect(result).toEqual([{kind:'fetch',outcome:'TimeoutError',complete:false},{kind:'read',outcome:'TimeoutError',complete:false}]);
});

test('a dropped network request reports saved progress and permits a later retry', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault=new BlobVault(), model={url:'/binary',sha256:'network-drop',bytes:12};
    try { await downloadResumable(model,'network-drop',{vault,blockSize:4,
      fetcher:async()=>new Response(new Uint8Array([0,1,2,3])) }); } catch {}
    let message;
    try { await downloadResumable(model,'network-drop',{vault,blockSize:4,
      fetcher:async()=>{throw new TypeError('Load failed');} }); } catch(error) { message=error.message; }
    const saved=(await vault.get('files','network-drop')).size;
    let range;
    await downloadResumable(model,'network-drop',{vault,blockSize:4,fetcher:async(url,options)=>{
      range=options.headers.Range;
      return new Response(new Uint8Array([4,5,6,7,8,9,10,11]),{status:206,headers:{'content-range':'bytes 4-11/12'}});
    }});
    return {message,saved,range,bytes:[...new Uint8Array(await (await vault.read('network-drop')).arrayBuffer())]};
  });
  expect(result).toEqual({
    message:'La conexión se interrumpió. El progreso guardado se conserva; revisa internet y pulsa Continuar descarga.',
    saved:4,range:'bytes=4-',bytes:[0,1,2,3,4,5,6,7,8,9,10,11],
  });
});

test('an ignored Range never retransfers the saved prefix or deletes progress', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  const result = await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const { downloadResumable, BlobVault } = window.resumeFixture;
    const vault = new BlobVault(), model={url:'/binary',sha256:'ignored',bytes:12};
    try {await downloadResumable(model,'ignored',{vault,blockSize:4,fetcher:async()=>new Response(new Uint8Array([0,1,2,3,4,5,6,7]))});} catch {}
    let request, error, cancelled=false;
    try { await downloadResumable(model,'ignored',{vault,blockSize:4,fetcher:async(url,options)=>{
      request={range:options.headers.Range,cache:options.cache};
      return new Response(new ReadableStream({cancel(){cancelled=true;}}));
    }}); } catch(e) { error=e.message; }
    return {request,error,cancelled,saved:(await vault.get('files','ignored')).size};
  });
  expect(result.request).toEqual({range:'bytes=8-',cache:'no-store'});
  expect(result.error).toContain('no respetó');
  expect(result.cancelled).toBe(true);
  expect(result.saved).toBe(8);
});

test('a network interruption saves even the partial block and reload resumes at that exact byte', async ({ page }) => {
  await page.route('**/storage-fixture.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.goto('/storage-fixture.html');
  await page.evaluate(async () => {
    await import('/storage-fixture.js');
    const {downloadResumable}=window.resumeFixture;
    try {await downloadResumable({url:'/binary',sha256:'partial',bytes:12},'partial',{
      blockSize:4,idleMs:40,fetcher:async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array([0,1,2,3,4,5]));}})),
    });} catch {}
  });
  await page.reload();
  const result=await page.evaluate(async()=>{
    await import('/storage-fixture.js');
    const {downloadResumable,BlobVault}=window.resumeFixture;
    const vault=new BlobVault(), saved=(await vault.get('files','partial')).size, progress=[];
    let range;
    await downloadResumable({url:'/binary',sha256:'partial',bytes:12},'partial',{vault,blockSize:4,onProgress:n=>progress.push(n),fetcher:async(url,options)=>{
      range=options.headers.Range;
      return new Response(new Uint8Array([6,7,8,9,10,11]),{status:206,headers:{'content-range':'bytes 6-11/12'}});
    }});
    return {saved,range,firstProgress:progress[0],bytes:[...new Uint8Array(await (await vault.read('partial')).arrayBuffer())]};
  });
  expect(result).toEqual({saved:6,range:'bytes=6-',firstProgress:6,bytes:[0,1,2,3,4,5,6,7,8,9,10,11]});
});
