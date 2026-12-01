import { test, expect } from '@playwright/test';
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

// This fixture replaces only model bytes; never cache or fetch a real model through it.
test.use({serviceWorkers:'block'});

const size = 8 * 1024 * 1024;
const hash = createHash('sha256').update(Buffer.alloc(size, 42)).digest('hex');
const url = 'https://huggingface.co/guardian-download-ui-fixture.bin';
const bundle = await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'synthetic-download-only',
  setup(builder) {
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/}, async () => ({resolveDir:resolve('src'),contents:
      await readFile('src/engine.js','utf8') + `\nObject.assign(MODELS[0], ${JSON.stringify({url,bytes:size,sha256:hash,resumeResolver:'',parallelRanges:1})});
LocalEngine.prototype.activateModel = async function () { throw Error('Archivo de prueba verificado; inferencia deshabilitada.'); };`,
    }));
  },
}]});

const resumeEndpoint = 'https://rough-resonance-17b6.yilberel.workers.dev/v1/model-resume';
const directModelUrl = 'https://huggingface.co/guardian-direct-range-fixture.bin';
const signedModelUrl = 'https://us.aws.cdn.hf.co/guardian-signed-range-fixture.bin?token=test';
const directBundle = await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'synthetic-direct-range-resume',
  setup(builder) {
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/}, async () => ({resolveDir:resolve('src'),contents:
      await readFile('src/engine.js','utf8') + `\nObject.assign(MODELS[0], ${JSON.stringify({url:directModelUrl,bytes:size,sha256:hash,resumeResolver:resumeEndpoint,parallelRanges:1})});
LocalEngine.prototype.activateModel = async function () { throw Error('Archivo de prueba verificado; inferencia deshabilitada.'); };`,
    }));
  },
}]});

const repeatedSize = 12 * 1024 * 1024;
const repeatedUrl = 'https://huggingface.co/guardian-repeated-pause-fixture.bin';
const repeatedHash = createHash('sha256').update(Buffer.alloc(repeatedSize, 42)).digest('hex');
const repeatedBundle = await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'synthetic-repeated-pause-download',
  setup(builder) {
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/}, async () => ({resolveDir:resolve('src'),contents:
      await readFile('src/engine.js','utf8') + `\nObject.assign(MODELS[0], ${JSON.stringify({url:repeatedUrl,bytes:repeatedSize,sha256:repeatedHash,resumeResolver:'',parallelRanges:1})});
LocalEngine.prototype.activateModel = async function () { throw Error('Archivo de prueba verificado; inferencia deshabilitada.'); };`,
    }));
  },
}]});

const parallelBlockSize = 4 * 1024 * 1024;
const parallelBytes = Buffer.concat(Array.from({ length: 4 }, (_, index) => Buffer.alloc(parallelBlockSize, 42 + index)));
const parallelSize = parallelBytes.length;
const parallelHash = createHash('sha256').update(parallelBytes).digest('hex');
const parallelUrl = 'https://huggingface.co/guardian-parallel-range-fixture.bin';
const parallelBundle = await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'synthetic-parallel-range-download',
  setup(builder) {
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/}, async () => ({resolveDir:resolve('src'),contents:
      await readFile('src/engine.js','utf8') + `\nObject.assign(MODELS[0], ${JSON.stringify({url:parallelUrl,bytes:parallelSize,sha256:parallelHash,resumeResolver:resumeEndpoint,parallelRanges:2})});
LocalEngine.prototype.activateModel = async function () { throw Error('Archivo paralelo de prueba verificado; inferencia deshabilitada.'); };`,
    }));
  },
}]});

const activeBundle = await build({entryPoints:['src/main.js'],bundle:true,format:'esm',write:false,platform:'browser',plugins:[{
  name:'synthetic-active-model',
  setup(builder) {
    builder.onLoad({filter:/[\\/]src[\\/]engine\.js$/}, async () => ({resolveDir:resolve('src'),contents:
      await readFile('src/engine.js','utf8') + `\nObject.assign(MODELS[0], ${JSON.stringify({url,bytes:size,sha256:hash,resumeResolver:''})});
LocalEngine.prototype.install = async function (id) { this.modelId = id; this.runtime = { isModelLoaded: () => true }; this.notify('ready', { model: id }); };
LocalEngine.prototype.installed = async function () { return this.runtime?.isModelLoaded() ? [this.modelId] : []; };`,
    }));
  },
}]});

for (const interruption of ['pause', 'reload while downloading', 'Safari suspension', 'network interruption']) test(`real download controls survive ${interruption} and resume the saved byte offset`, async ({page}) => {
  await page.route('https://huggingface.co/**',route=>route.abort());
  await page.route('**/assets/main.js',route=>route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.addInitScript(({url,size,interruption})=>{
    if(navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Offline shell is covered separately; synthetic download fixture.');}});
    const original=window.fetch.bind(window);
    window.fixtureRequests=[];
    window.fetch=(input,options={})=>{
      if(String(input)!==url) return original(input,options);
      window.fixtureRequests.push({range:options.headers?.Range,cache:options.cache});
      if(options.headers?.Range) {
        const start=Number(options.headers.Range.match(/\d+/)[0]);
        return Promise.resolve(new Response(new Uint8Array(size-start).fill(42),{status:206,headers:{'content-range':`bytes ${start}-${size-1}/${size}`}}));
      }
      // First half commits; exercise either an explicit abort or an abrupt link loss.
      return Promise.resolve(new Response(new ReadableStream({
        start(controller){
          controller.enqueue(new Uint8Array(size/2+(interruption==='network interruption'?17:0)).fill(42));
          if(interruption==='network interruption') controller.close();
        },
        cancel(){return new Promise(()=>{});},
      })));
    };
  },{url,size,interruption});
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Preparar sin conexión',exact:true}).click();
  if (interruption === 'network interruption')
    await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
  else await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  if (interruption !== 'reload while downloading') {
    if (interruption === 'pause') await page.locator('#cancel-download').click();
    else if (interruption === 'Safari suspension') await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    });
    await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
    await expect(page.locator('#model-list')).toContainText('4 MB guardados de 8 MB');
  }
  const samePageResume = ['pause', 'network interruption'].includes(interruption);
  if (!samePageResume) {
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  }
  if (!samePageResume) await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.getByRole('button',{name:'Activar',exact:true})).toBeEnabled();
  await expect(page.locator('#storage-issue')).toContainText('Archivo de prueba verificado');
  const savedOffset = interruption === 'network interruption' ? 4194304+17 : 4194304;
  expect(await page.evaluate(()=>window.fixtureRequests)).toEqual(samePageResume ? [
    {range:undefined,cache:'no-store'},
    {range:`bytes=${savedOffset}-`,cache:'no-store'},
  ] : [{range:`bytes=${savedOffset}-`,cache:'no-store'}]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('two pauses preserve monotonic progress and resume from each exact IndexedDB byte offset', async ({page}) => {
  const blockSize = 4 * 1024 * 1024;
  const firstTail = 512 * 1024;
  const secondTail = 256 * 1024;
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({contentType:'text/javascript',body:repeatedBundle.outputFiles[0].text}));
  await page.addInitScript(({url,size,blockSize,firstTail,secondTail}) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only.');}});
    const original = window.fetch.bind(window);
    window.fixtureRequests = [];
    window.fetch = (input, options = {}) => {
      if (String(input) !== url) return original(input, options);
      const range = options.headers?.Range;
      const start = range ? Number(range.match(/\d+/)[0]) : 0;
      const attempt = window.fixtureRequests.length;
      const payload = attempt === 0 ? blockSize + firstTail : attempt === 1 ? blockSize + secondTail : size - start;
      window.fixtureRequests.push({range, cache:options.cache});
      const status = start ? 206 : 200;
      const headers = start ? {'content-range':`bytes ${start}-${size - 1}/${size}`} : {};
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(payload).fill(42));
          if (attempt >= 2) controller.close();
        },
      }), {status, headers}));
    };
  }, {url:repeatedUrl,size:repeatedSize,blockSize,firstTail,secondTail});

  const readSavedBytes = () => page.evaluate(total => new Promise((resolve, reject) => {
    const open = indexedDB.open('guardian-model-blobs-v2', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const read = db.transaction('files').objectStore('files').getAll();
      read.onerror = () => { db.close(); reject(read.error); };
      read.onsuccess = () => {
        const record = read.result.find(file => file.total === total && !file.complete);
        db.close();
        resolve(record?.size || 0);
      };
    };
  }), repeatedSize);
  const pauseAndRead = async expected => {
    await page.locator('#cancel-download').click();
    await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
    await expect(page.locator('#storage-issue')).toContainText('Descarga pausada. Los bloques guardados se conservan.');
    await expect(page.locator('#toast')).toContainText('Operación pausada. El contenido guardado se conserva.');
    const saved = await readSavedBytes();
    expect(saved).toBe(expected);
    return saved;
  };

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Preparar sin conexión',exact:true}).click();
  await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  const afterFirstPause = await pauseAndRead(blockSize + firstTail);

  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.locator('#download-progress p')).toContainText('9 MB guardados');
  const afterSecondPause = await pauseAndRead(blockSize * 2 + firstTail + secondTail);
  expect(afterSecondPause).toBeGreaterThan(afterFirstPause);

  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.getByRole('button',{name:'Activar',exact:true})).toBeEnabled();
  await expect(page.locator('#storage-issue')).toContainText('Archivo de prueba verificado');
  expect(await page.evaluate(() => window.fixtureRequests)).toEqual([
    {range:undefined,cache:'no-store'},
    {range:`bytes=${blockSize + firstTail}-`,cache:'no-store'},
    {range:`bytes=${blockSize * 2 + firstTail + secondTail}-`,cache:'no-store'},
  ]);
});

test('download progress shows recent speed and an approximate remaining time', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.addInitScript(({ url, size }) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, 'register', { value: async () => { throw Error('Fixture only.'); } });
    const original = window.fetch.bind(window);
    window.fetch = (input, options = {}) => {
      if (String(input) !== url) return original(input, options);
      return Promise.resolve(new Response(new ReadableStream({
        async start(controller) {
          for (let offset = 0; offset < size; offset += 1024 * 1024) {
            controller.enqueue(new Uint8Array(Math.min(1024 * 1024, size - offset)).fill(42));
            await new Promise(resolve => setTimeout(resolve, 1200));
          }
          controller.close();
        },
      })));
    };
  }, { url, size });

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#model-status').click();
  await page.getByRole('button', { name: 'Preparar sin conexión', exact: true }).click();
  await expect(page.locator('#download-progress p')).toContainText(/\/s · aprox\./, { timeout: 15_000 });
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button', { name: 'Continuar descarga', exact: true })).toBeEnabled();
});

test('two parallel ranges are checked and committed in byte order', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: parallelBundle.outputFiles[0].text }));
  await page.addInitScript(({ resolver, signedBase, size }) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, 'register', { value: async () => { throw Error('Fixture only.'); } });
    const original = window.fetch.bind(window);
    window.parallelRanges = [];
    window.resolvedOffsets = [];
    window.activeRanges = 0;
    window.maxActiveRanges = 0;
    window.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.startsWith(resolver)) {
        const offset = Number(new URL(requestUrl).searchParams.get('offset'));
        window.resolvedOffsets.push(offset);
        return Response.json({ url: `${signedBase}${offset}`, offset });
      }
      if (requestUrl.startsWith(signedBase)) {
        const range = new Headers(options.headers).get('range');
        const match = range?.match(/^bytes=(\d+)-(\d+)$/);
        if (!match) throw Error(`Invalid range header: ${range}`);
        const start = Number(match[1]), end = Number(match[2]);
        window.parallelRanges.push(range);
        window.activeRanges++;
        window.maxActiveRanges = Math.max(window.maxActiveRanges, window.activeRanges);
        await new Promise(resolve => setTimeout(resolve, 50));
        window.activeRanges--;
        return new Response(new Uint8Array(end - start + 1).fill(42 + Math.floor(start / (4 * 1024 * 1024))), {
          status: 206, headers: { 'content-range': `bytes ${start}-${end}/${size}` },
        });
      }
      return original(input, options);
    };
  }, { resolver: resumeEndpoint, signedBase: 'https://us.aws.cdn.hf.co/guardian-parallel-', size: parallelSize });

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#model-status').click();
  await page.getByRole('button', { name: 'Preparar sin conexión', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Activar', exact: true })).toBeEnabled();
  await expect(page.locator('#storage-issue')).toContainText('Archivo paralelo de prueba verificado');
  const parallelResult = await page.evaluate(() => ({ ranges: window.parallelRanges.sort((a,b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0])), offsets: window.resolvedOffsets.sort((a,b) => a-b), max: window.maxActiveRanges }));
  expect(parallelResult).toEqual({
    ranges: ['bytes=0-4194303', 'bytes=4194304-8388607', 'bytes=8388608-12582911', 'bytes=12582912-16777215'],
    offsets: [0, 4194304, 8388608, 12582912], max: 2,
  });
});

test('a completed parallel range survives pausing its slower neighbor', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: parallelBundle.outputFiles[0].text }));
  await page.addInitScript(({ resolver, signedBase, size, blockSize }) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, 'register', { value: async () => { throw Error('Fixture only.'); } });
    const original = window.fetch.bind(window);
    window.resolvedOffsets = [];
    window.progressValues = [];
    window.holdSecondRange = true;
    window.secondRangePending = false;
    window.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.startsWith(resolver)) {
        const offset = Number(new URL(requestUrl).searchParams.get('offset'));
        window.resolvedOffsets.push(offset);
        return Response.json({ url: `${signedBase}${offset}`, offset });
      }
      if (requestUrl.startsWith(signedBase)) {
        const range = new Headers(options.headers).get('range');
        const match = range?.match(/^bytes=(\d+)-(\d+)$/);
        if (!match) throw Error(`Invalid range header: ${range}`);
        const start = Number(match[1]), end = Number(match[2]);
        if (start === blockSize && window.holdSecondRange) {
          window.secondRangePending = true;
          await new Promise((resolve, reject) => {
            const timer = setTimeout(resolve, 10000);
            options.signal?.addEventListener('abort', () => {
              clearTimeout(timer);
              reject(new DOMException('Paused fixture range.', 'AbortError'));
            }, { once: true });
          });
        } else await new Promise(resolve => setTimeout(resolve, 30));
        return new Response(new Uint8Array(end - start + 1).fill(42 + Math.floor(start / blockSize)), {
          status: 206, headers: { 'content-range': `bytes ${start}-${end}/${size}` },
        });
      }
      return original(input, options);
    };
  }, { resolver: resumeEndpoint, signedBase: 'https://us.aws.cdn.hf.co/guardian-partial-commit-', size: parallelSize, blockSize: parallelBlockSize });

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#model-status').click();
  await page.evaluate(() => {
    const progress = document.querySelector('#download-progress p');
    const observe = () => {
      const match = progress.textContent.match(/Descargando · ([\d.]+) MB de/);
      if (match) window.progressValues.push(Number(match[1]));
    };
    new MutationObserver(observe).observe(progress, { childList: true, subtree: true, characterData: true });
  });
  await page.getByRole('button', { name: 'Preparar sin conexión', exact: true }).click();
  await page.waitForFunction(() => window.secondRangePending && (document.querySelector('#download-progress p')?.textContent || '').includes('4 MB guardados'), null, { timeout: 15_000 });
  await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button', { name: 'Continuar descarga', exact: true })).toBeEnabled();
  await expect(page.locator('#model-list')).toContainText('4 MB guardados de 17 MB');
  await page.evaluate(() => { window.holdSecondRange = false; });
  await page.getByRole('button', { name: 'Continuar descarga', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Activar', exact: true })).toBeEnabled();
  await expect(page.locator('#storage-issue')).toContainText('Archivo paralelo de prueba verificado');
  expect(await page.evaluate(() => window.resolvedOffsets)).toEqual([0, parallelBlockSize, parallelBlockSize, parallelBlockSize * 2, parallelBlockSize * 3]);
  const progress = await page.evaluate(() => window.progressValues);
  expect(progress.length).toBeGreaterThan(0);
  expect(progress.every((value, index) => index === 0 || value >= progress[index - 1])).toBe(true);
});

test('pausing two in-flight ranges keeps completed blocks and resumes from the next exact byte', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: parallelBundle.outputFiles[0].text }));
  await page.addInitScript(({ resolver, signedBase, size }) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker, 'register', { value: async () => { throw Error('Fixture only.'); } });
    const original = window.fetch.bind(window);
    window.parallelRanges = [];
    window.resolvedOffsets = [];
    window.activeRanges = 0;
    window.slowPending = false;
    window.slowBatch = true;
    window.fetch = async (input, options = {}) => {
      const requestUrl = String(input);
      if (requestUrl.startsWith(resolver)) {
        const offset = Number(new URL(requestUrl).searchParams.get('offset'));
        window.resolvedOffsets.push(offset);
        return Response.json({ url: `${signedBase}${offset}`, offset });
      }
      if (requestUrl.startsWith(signedBase)) {
        const range = new Headers(options.headers).get('range');
        const match = range?.match(/^bytes=(\d+)-(\d+)$/);
        if (!match) throw Error(`Invalid range header: ${range}`);
        const start = Number(match[1]), end = Number(match[2]);
        window.parallelRanges.push(range);
        window.activeRanges++;
        try {
          if (window.slowBatch && start >= size / 2) {
            window.slowPending = true;
            await new Promise((resolve, reject) => {
              const timer = setTimeout(resolve, 5000);
              options.signal?.addEventListener('abort', () => {
                clearTimeout(timer);
                reject(new DOMException('Paused fixture range.', 'AbortError'));
              }, { once: true });
          });
          } else await new Promise(resolve => setTimeout(resolve, 30));
        } finally { window.activeRanges--; }
        return new Response(new Uint8Array(end - start + 1).fill(42 + Math.floor(start / (4 * 1024 * 1024))), {
          status: 206, headers: { 'content-range': `bytes ${start}-${end}/${size}` },
        });
      }
      return original(input, options);
    };
  }, { resolver: resumeEndpoint, signedBase: 'https://us.aws.cdn.hf.co/guardian-parallel-', size: parallelSize });

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#model-status').click();
  await page.getByRole('button', { name: 'Preparar sin conexión', exact: true }).click();
  await page.waitForFunction(() => window.slowPending && window.activeRanges === 2, null, { timeout: 15_000 });
  await expect(page.locator('#download-progress p')).toContainText('8 MB guardados');
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button', { name: 'Continuar descarga', exact: true })).toBeEnabled();
  await expect(page.locator('#model-list')).toContainText('8 MB guardados de 17 MB');
  await page.evaluate(() => { window.slowBatch = false; });
  await page.getByRole('button', { name: 'Continuar descarga', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Activar', exact: true })).toBeEnabled();
  await expect(page.locator('#storage-issue')).toContainText('Archivo paralelo de prueba verificado');
  const resumedOffsets = await page.evaluate(() => {
    const values = window.resolvedOffsets;
    return [values.slice(0,2).sort((a,b) => a-b), values.slice(2,4).sort((a,b) => a-b), values.slice(4,6).sort((a,b) => a-b)];
  });
  expect(resumedOffsets).toEqual([[0,4194304],[8388608,12582912],[8388608,12582912]]);
  expect(await page.evaluate(() => window.parallelRanges)).toContain('bytes=8388608-12582911');
});

test('resume obtains a fresh CDN URL and sends Range directly to it', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({contentType:'text/javascript',body:directBundle.outputFiles[0].text}));
  await page.addInitScript(({url,resumeEndpoint,signedUrl,size}) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only.');}});
    const original = window.fetch.bind(window);
    window.fixtureRequests = [];
    window.fetch = (input, options = {}) => {
      const requestUrl = String(input);
      const range = options.headers?.Range;
      if (requestUrl.startsWith(resumeEndpoint)) {
        const offset = Number(new URL(requestUrl).searchParams.get('offset'));
        window.fixtureRequests.push({kind:'resolve',offset,cache:options.cache});
        return Promise.resolve(Response.json({url:signedUrl,offset}));
      }
      if (requestUrl === url) {
        window.fixtureRequests.push({kind:'model',range,cache:options.cache});
        return Promise.resolve(new Response(new ReadableStream({
          start(controller) { controller.enqueue(new Uint8Array(size / 2).fill(42)); },
        })));
      }
      if (requestUrl === signedUrl) {
        const offset = Number(range?.match(/\d+/)?.[0] || 0);
        window.fixtureRequests.push({kind:'cdn',range,cache:options.cache});
        return Promise.resolve(new Response(new Uint8Array(size - offset).fill(42), {
          status:206,headers:{'content-range':`bytes ${offset}-${size - 1}/${size}`},
        }));
      }
      return original(input, options);
    };
  }, {url:directModelUrl,resumeEndpoint,signedUrl:signedModelUrl,size});

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Preparar sin conexión',exact:true}).click();
  await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.getByRole('button',{name:'Activar',exact:true})).toBeEnabled();
  expect(await page.evaluate(() => window.fixtureRequests)).toEqual([
    {kind:'model',range:undefined,cache:'no-store'},
    {kind:'resolve',offset:4194304,cache:'no-store'},
    {kind:'cdn',range:'bytes=4194304-',cache:'no-store'},
  ]);
});

test('rapid taps cannot replace the active download controller or hide its pause button', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.addInitScript(({url,size}) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only.');}});
    const original = window.fetch.bind(window);
    window.fixtureRequests = [];
    window.fetch = (input, options = {}) => {
      if (String(input) !== url) return original(input, options);
      window.fixtureRequests.push({range:options.headers?.Range,cache:options.cache});
      if (options.headers?.Range) {
        const start = Number(options.headers.Range.match(/\d+/)[0]);
        return Promise.resolve(new Response(new Uint8Array(size - start).fill(42), {
          status:206, headers:{'content-range':`bytes ${start}-${size - 1}/${size}`},
        }));
      }
      return Promise.resolve(new Response(new ReadableStream({
        start(controller) { controller.enqueue(new Uint8Array(size / 2).fill(42)); },
      })));
    };
  }, {url,size});

  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.evaluate(() => {
    const button = document.querySelector('#model-list [data-model="qwen3-4b"]');
    button.click();
    button.click();
  });
  await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  await expect(page.locator('#cancel-download')).toBeVisible();
  expect(await page.evaluate(() => window.fixtureRequests)).toEqual([{range:undefined,cache:'no-store'}]);
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
});

test('retrying while offline keeps saved bytes and resumes in the same page when online returns', async ({page}) => {
  await page.route('https://huggingface.co/**', route => route.abort());
  await page.route('**/assets/main.js', route => route.fulfill({contentType:'text/javascript',body:bundle.outputFiles[0].text}));
  await page.addInitScript(({url,size}) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only.');}});
    const original=window.fetch.bind(window);
    window.fixtureRequests=[];
    window.fetch=(input,options={})=>{
      if(String(input)!==url) return original(input,options);
      window.fixtureRequests.push(options.headers?.Range);
      if(options.headers?.Range) {
        const start=Number(options.headers.Range.match(/\d+/)[0]);
        return Promise.resolve(new Response(new Uint8Array(size-start).fill(42),{status:206,headers:{'content-range':`bytes ${start}-${size-1}/${size}`}}));
      }
      return Promise.resolve(new Response(new ReadableStream({
        start(controller){controller.enqueue(new Uint8Array(size/2).fill(42));},
        cancel(){return new Promise(()=>{});},
      })));
    };
  },{url,size});
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Preparar sin conexión',exact:true}).click();
  await expect(page.locator('#download-progress p')).toContainText('4 MB guardados');
  await page.locator('#cancel-download').click();
  await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();

  await page.context().setOffline(true);
  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.locator('#storage-issue')).toContainText('El progreso guardado se conserva');
  await expect(page.locator('#storage-issue')).toContainText('conéctate y pulsa Continuar descarga');
  await expect(page.getByRole('button',{name:'Continuar descarga',exact:true})).toBeEnabled();
  await expect(page.locator('#model-list')).toContainText('4 MB guardados de 8 MB');

  await page.context().setOffline(false);
  await page.getByRole('button',{name:'Continuar descarga',exact:true}).click();
  await expect(page.getByRole('button',{name:'Activar',exact:true})).toBeEnabled();
  expect(await page.evaluate(()=>window.fixtureRequests)).toEqual([undefined,'bytes=4194304-']);
});

test('activating the chat model does not start the optional Whisper download', async ({page}) => {
  let voiceRequests = 0;
  await page.route('https://huggingface.co/**', route => {
    if (new URL(route.request().url()).pathname.includes('/Xenova/whisper-tiny/')) voiceRequests++;
    return route.abort();
  });
  await page.route('**/assets/main.js', route => route.fulfill({contentType:'text/javascript',body:activeBundle.outputFiles[0].text}));
  await page.addInitScript(({url,size}) => {
    if (navigator.serviceWorker) Object.defineProperty(navigator.serviceWorker,'register',{value:async()=>{throw Error('Fixture only.');}});
    const original=window.fetch.bind(window);
    window.fetch=(input,options={})=>{
      if(String(input)!==url) return original(input,options);
      return Promise.resolve(new Response(new Uint8Array(size).fill(42)));
    };
  },{url,size});
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.locator('#model-status').click();
  await page.getByRole('button',{name:'Preparar sin conexión',exact:true}).click();
  await expect(page.locator('#model-list [data-model="qwen3-4b"]')).toHaveText('Activo');
  await expect(page.locator('#voice-download-status')).toContainText('aproximadamente 42 MB');
  await expect(page.locator('#install-voice')).toBeEnabled();
  await expect(page.locator('#download-count')).toHaveText('1');
  expect(voiceRequests).toBe(0);
});
