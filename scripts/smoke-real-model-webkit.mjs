// Manual end-to-end smoke test for the real production model.
// Uses a disposable Playwright context; it never opens the user's browser profile.
import { webkit } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const origin = (process.argv[2] || process.env.GUARDIAN_PRODUCTION_ORIGIN || 'https://guardian-534.pages.dev').replace(/\/+$/, '');
const release = JSON.parse(await readFile('dist/release.json', 'utf8'));
const browser = await webkit.launch();
const context = await browser.newContext({
  viewport: { width: 440, height: 956 }, screen: { width: 440, height: 956 },
  deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1',
  acceptDownloads: true,
});
const page = await context.newPage();
const pageErrors = [];
const blockedExternalRequests = [];
let transferRequests = [];
page.on('pageerror', error => pageErrors.push(error.message));

async function waitForLatestAnswer(timeout = 240_000) {
  await page.waitForFunction(() => {
    const answers = [...document.querySelectorAll('#conversation article.message.assistant')];
    const last = answers.at(-1);
    return last?.querySelector('.message-actions') && last.querySelector('.message-body')?.innerText.trim();
  }, null, { timeout });
  const last = page.locator('#conversation article.message.assistant').last();
  const text = (await last.locator('.message-body').innerText()).trim();
  const meta = (await last.locator('.message-meta').innerText()).trim();
  if (text.startsWith('No pude completar la respuesta.')) throw Error(text);
  if (!meta.startsWith('Guardián · ')) throw Error(`La respuesta no usó el modelo local: ${meta || 'sin metadatos'}`);
  return { text, meta };
}

try {
  if (['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) {
    await page.addInitScript(({ origin }) => {
      const nativeFetch = window.fetch.bind(window);
      const key = '__guardian_download_smoke_network';
      window.fetch = async (input, init) => {
        const original = new URL(typeof input === 'string' ? input : input.url, location.href);
        let target = original;
        if (original.hostname === 'rough-resonance-17b6.yilberel.workers.dev' && original.pathname === '/v1/model-resume') {
          target = new URL(`${original.pathname}${original.search}`, origin);
        }
        const response = await nativeFetch(target.href, init);
        if (original.hostname === 'rough-resonance-17b6.yilberel.workers.dev' || original.hostname === 'huggingface.co' || original.hostname.endsWith('.hf.co')) {
          let events = [];
          try { events = JSON.parse(sessionStorage.getItem(key) || '[]'); } catch {}
          events.push({ requestHost: original.host, targetHost: target.host, offset: original.searchParams.get('offset'),
            range: new Headers(init?.headers || (input instanceof Request ? input.headers : undefined)).get('range'),
            status: response.status, contentRange: response.headers.get('content-range'),
            responseHost: response.url ? new URL(response.url).host : null });
          try { sessionStorage.setItem(key, JSON.stringify(events)); } catch {}
        }
        return response;
      };
    }, { origin });
  }
  const started = Date.now();
  const response = await page.goto(origin, { waitUntil: 'domcontentloaded', timeout: 90_000 });
  if (!response?.ok()) throw Error(`Publicación respondió HTTP ${response?.status()}.`);
  await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 90_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30_000 });
  const published = await page.evaluate(() => fetch('./release.json').then(result => result.json()));
  if (published.version !== release.version) throw Error(`La versión publicada (${published.version}) no coincide con el build (${release.version}).`);

  await page.locator('#model-status').click();
  const modelButton = page.locator('#model-list [data-model="qwen3-4b"]');
  const initialLabel = (await modelButton.innerText()).trim();
  const alreadyActive = initialLabel === 'Activo';
  if (!alreadyActive) await modelButton.click();

  const pauseAtSavedMegabytes = async (targetMegabytes, { reload = false } = {}) => {
    try {
      await page.waitForFunction(target => {
        const progress = document.querySelector('#download-progress p')?.innerText || '';
        const saved = Number(progress.match(/(?:^|\s)(\d+(?:[.,]\d+)?) MB guardados/)?.[1]?.replace(',', '.') || 0);
        const pause = document.querySelector('#cancel-download');
        return saved >= target && pause && !pause.hidden && pause.textContent.includes('Pausar descarga');
      }, targetMegabytes, { timeout: 180_000 });
    } catch (error) {
      const state = {
        requestedPauseMB: targetMegabytes,
        progress: await page.locator('#download-progress p').innerText().catch(() => ''),
        modelRow: await page.locator('#model-list').innerText().catch(() => ''),
        storageIssue: await page.locator('#storage-issue').innerText().catch(() => ''),
        transferRequests: await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('__guardian_download_smoke_network') || '[]'); } catch { return []; } }),
      };
      console.error(`No se alcanzó el punto de pausa: ${JSON.stringify(state)}`);
      throw error;
    }
    const progress = (await page.locator('#download-progress p').innerText()).trim();
    await page.locator('#cancel-download').click();
    try {
      await page.waitForFunction(target => {
        const row = document.querySelector('#model-list')?.innerText || '';
        const saved = Number(row.match(/(?:^|\s)(\d+(?:[.,]\d+)?) MB guardados/)?.[1]?.replace(',', '.') || 0);
        return document.querySelector('#model-list [data-model="qwen3-4b"]')?.textContent.trim() === 'Continuar descarga' && saved >= target;
      }, targetMegabytes, { timeout: 90_000 });
    } catch (error) {
      console.error(`Pausa solicitada pero el estado no se reflejó: ${JSON.stringify({progress:await page.locator('#download-progress p').innerText().catch(() => ''),modelRow:await page.locator('#model-list').innerText().catch(() => ''),storageIssue:await page.locator('#storage-issue').innerText().catch(() => ''),state:await page.evaluate(() => ({status:document.querySelector('#model-status')?.textContent,button:document.querySelector('#model-list [data-model="qwen3-4b"]')?.textContent}))})}`);
      throw error;
    }
    const row = await page.locator('#model-list').innerText();
    const savedMegabytes = Number(row.match(/(?:^|\s)(\d+(?:[.,]\d+)?) MB guardados/)?.[1]?.replace(',', '.') || 0);
    if (!savedMegabytes) throw Error(`La pausa no mostró bytes guardados: ${row}`);
    console.log(`Pausa real: ${savedMegabytes} MB guardados · ${progress}`);
    if (reload) {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 90_000 });
      await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 90_000 });
      await page.locator('#model-status').click();
    }
    await page.waitForFunction(() => document.querySelector('#model-list [data-model="qwen3-4b"]')?.textContent.trim() === 'Continuar descarga', null, { timeout: 90_000 });
    await modelButton.click();
    await page.waitForFunction(() => {
      const pause = document.querySelector('#cancel-download');
      return pause && !pause.hidden && pause.textContent.includes('Pausar descarga');
    }, null, { timeout: 90_000 });
    return savedMegabytes;
  };

  let pauseCount = 0;
  if (!alreadyActive) {
    const firstSaved = await pauseAtSavedMegabytes(4, { reload: true });
    await pauseAtSavedMegabytes(firstSaved + 4);
    pauseCount = 2;
  }

  let lastProgress = '';
  let lastLogAt = 0;
  let activated = alreadyActive;
  while (Date.now() - started < 25 * 60_000) {
    const label = (await modelButton.innerText().catch(() => '')).trim();
    if (label === 'Activo') { activated = true; break; }
    const progress = (await page.locator('#download-progress p').innerText().catch(() => '')).trim();
    const elapsed = Math.floor((Date.now() - started) / 1000);
    if (progress !== lastProgress || Date.now() - lastLogAt >= 30_000) {
      console.log(`${elapsed}s · ${label || 'descarga'} · ${progress || 'preparando'}`);
      lastProgress = progress; lastLogAt = Date.now();
    }
    const actionable = await modelButton.isEnabled().catch(() => false);
    if (actionable && (label === 'Activar' || label === 'Continuar descarga')) {
      const failure = (await page.locator('#storage-issue').innerText().catch(() => '')).trim();
      throw Error(`La operación terminó sin activar el modelo (${label}). ${failure}`);
    }
    await page.waitForTimeout(5_000);
  }
  if (!activated) throw Error('La descarga, verificación o activación excedió los 25 minutos.');
  console.log(`${Math.floor((Date.now() - started) / 1000)}s · modelo verificado y activo en WebKit.`);

  await page.getByRole('button', { name: 'Cerrar descargas', exact: true }).click();
  await context.route('https://**/*', async route => { blockedExternalRequests.push(route.request().url()); await route.abort(); });
  await context.setOffline(true);
  const connectivity = await page.evaluate(() => navigator.onLine);
  if (connectivity) throw Error('Playwright no pudo desconectar la sesión WebKit.');

  await page.locator('#input').fill('ola por q el yelo flota? explicamelo corto');
  await page.locator('#send').click();
  const firstAnswer = await waitForLatestAnswer();
  console.log(`Pregunta coloquial offline (${firstAnswer.meta}): ${firstAnswer.text}`);

  await page.locator('#input').fill('and when it melts, where does the water go?');
  await page.locator('#send').click();
  const followupAnswer = await waitForLatestAnswer();
  console.log(`Seguimiento en inglés offline (${followupAnswer.meta}): ${followupAnswer.text}`);

  await page.locator('#model-status').click();
  const diagnosticPending = page.waitForEvent('download');
  await page.locator('#storage-diagnostic').click();
  const diagnosticDownload = await diagnosticPending;
  const diagnostic = JSON.parse(await readFile(await diagnosticDownload.path(), 'utf8'));
  const expectedShell = { online: false, shellVersion: release.version, shellCached: true,
    shellCachedAssets: release.coreAssets, shellExpectedAssets: release.coreAssets };
  for (const [key, value] of Object.entries(expectedShell)) {
    if (diagnostic.connectivity[key] !== value) throw Error(`Diagnóstico offline incorrecto: ${key}=${diagnostic.connectivity[key]}, se esperaba ${value}.`);
  }
  if (!diagnostic.installed.includes('qwen3-4b')) throw Error('El diagnóstico offline no reconoce el modelo como instalado.');
  console.log(`Diagnóstico offline correcto: ${diagnostic.connectivity.shellCachedAssets}/${diagnostic.connectivity.shellExpectedAssets} archivos shell; modelo instalado; motor ${diagnostic.engine}.`);

  let coldReload;
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45_000 });
    await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 120_000 });
    await page.waitForFunction(() => document.querySelector('#model-status')?.textContent.includes('en dispositivo'), null, { timeout: 12 * 60_000 });
    coldReload = 'pasó';
    await page.locator('#input').fill('What were we talking about?');
    await page.locator('#send').click();
    const resumedAnswer = await waitForLatestAnswer();
    console.log(`Respuesta tras recarga offline (${resumedAnswer.meta}): ${resumedAnswer.text}`);
  } catch (error) {
    coldReload = `falló en WebKit emulado: ${error.message}`;
  }

  console.log(JSON.stringify({ release: release.version, modelActivated: activated, downloadPauses: pauseCount, offline: !connectivity,
    firstAnswer: firstAnswer.text.slice(0, 500), firstAnswerTiming: firstAnswer.meta,
    followupAnswer: followupAnswer.text.slice(0, 500), followupTiming: followupAnswer.meta, coldReload,
    blockedExternalRequests,
    transferRequests: await page.evaluate(() => { try { return JSON.parse(sessionStorage.getItem('__guardian_download_smoke_network') || '[]'); } catch { return []; } }),
    pageErrors, totalSeconds: Math.floor((Date.now() - started) / 1000) }, null, 2));
  if (pageErrors.length) throw Error(`Errores JavaScript: ${pageErrors.join(' | ')}`);
} finally {
  await context.close();
  await browser.close();
}
