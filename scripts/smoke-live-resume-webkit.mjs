// Short production smoke test for a completed parallel range followed by a pause.
// Uses a disposable WebKit context; the unfinished test download is removed on close.
import { webkit } from '@playwright/test';

const origin = (process.argv[2] || 'https://guardian-534.pages.dev').replace(/\/+$/, '');
const blockSize = 4 * 1024 * 1024;
const browser = await webkit.launch();
const context = await browser.newContext({
  viewport: { width: 440, height: 956 }, screen: { width: 440, height: 956 },
  deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
});
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', error => pageErrors.push(error.message));

try {
  await page.addInitScript(({ blockSize }) => {
    const nativeFetch = window.fetch.bind(window);
    window.__guardianLiveResume = { hold: true, pending: false, offsets: [], ranges: [], responses: [] };
    window.fetch = async (input, init = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url, location.href);
      if (url.hostname === 'rough-resonance-17b6.yilberel.workers.dev' && url.pathname === '/v1/model-resume') {
        window.__guardianLiveResume.offsets.push(Number(url.searchParams.get('offset')));
      }
      const header = new Headers(init.headers || (input instanceof Request ? input.headers : undefined)).get('range');
      const match = header?.match(/^bytes=(\d+)-(\d+)$/);
      const start = match ? Number(match[1]) : null;
      if (match && (url.hostname === 'huggingface.co' || url.hostname.endsWith('.hf.co'))) {
        window.__guardianLiveResume.ranges.push(header);
        if (start === blockSize && window.__guardianLiveResume.hold) {
          window.__guardianLiveResume.pending = true;
          return await new Promise((resolve, reject) => {
            const cancel = () => reject(new DOMException('Paused live smoke range.', 'AbortError'));
            if (init.signal?.aborted) return cancel();
            init.signal?.addEventListener('abort', cancel, { once: true });
          });
        }
        const response = await nativeFetch(input, init);
        window.__guardianLiveResume.responses.push({ start, status: response.status, contentRange: response.headers.get('content-range') });
        return response;
      }
      return nativeFetch(input, init);
    };
  }, { blockSize });

  const response = await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (!response?.ok()) throw Error(`Publicación respondió HTTP ${response?.status()}.`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 90_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
  await page.locator('#model-status').click();
  const button = page.locator('#model-list [data-model="qwen3-4b"]');
  if ((await button.innerText()).trim() === 'Activo') throw Error('El contexto de prueba no estaba vacío.');
  await button.click();

  await page.waitForFunction(() => window.__guardianLiveResume.pending && (document.querySelector('#download-progress p')?.textContent || '').includes('4 MB guardados'), null, { timeout: 90_000 });
  const firstProgress = (await page.locator('#download-progress p').innerText()).trim();
  await page.locator('#cancel-download').click();
  await expectContinue(page);
  const firstPause = await readSavedBytes(page);
  if (firstPause !== blockSize) throw Error(`La primera pausa guardó ${firstPause}; se esperaban ${blockSize} bytes completos.`);
  console.log(`Pausa 1 conservó ${firstPause} bytes: ${firstProgress}`);

  await page.evaluate(() => { window.__guardianLiveResume.hold = false; });
  await page.getByRole('button', { name: 'Continuar descarga', exact: true }).click();
  await page.waitForFunction(() => (document.querySelector('#download-progress p')?.textContent || '').includes('13 MB guardados'), null, { timeout: 180_000 });
  const secondProgress = (await page.locator('#download-progress p').innerText()).trim();
  await page.locator('#cancel-download').click();
  await expectContinue(page);
  const secondPause = await readSavedBytes(page);
  if (secondPause < blockSize * 3) throw Error(`La reanudación conservó solo ${secondPause} bytes.`);

  const trace = await page.evaluate(() => window.__guardianLiveResume);
  if (!trace.offsets.includes(blockSize)) throw Error('La reanudación no pidió una URL nueva desde el byte guardado.');
  if (!trace.responses.some(item => item.start === 0 && item.status === 206 && item.contentRange === `bytes 0-${blockSize - 1}/2497280736`)) {
    throw Error('El rango real inicial no fue confirmado con 206 y Content-Range exacto.');
  }
  if (pageErrors.length) throw Error(`Errores JavaScript: ${pageErrors.join(' | ')}`);
  console.log(JSON.stringify({ firstPauseBytes: firstPause, firstProgress, resumedThroughBytes: secondPause, secondProgress,
    rangeOffsetsRequested: trace.offsets, realRangeResponses: trace.responses, pageErrors }, null, 2));
} finally {
  await context.close();
  await browser.close();
}

async function expectContinue(page) {
  await page.waitForFunction(() => document.querySelector('#model-list [data-model="qwen3-4b"]')?.textContent.trim() === 'Continuar descarga', null, { timeout: 30_000 });
}

async function readSavedBytes(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const open = indexedDB.open('guardian-model-blobs-v2', 1);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const request = db.transaction('files').objectStore('files').getAll();
      request.onerror = () => { db.close(); reject(request.error); };
      request.onsuccess = () => {
        const record = request.result.find(file => file.total === 2497280736 && !file.complete);
        db.close();
        resolve(record?.size || 0);
      };
    };
  }));
}
