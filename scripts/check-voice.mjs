import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const context = await chromium.launchPersistentContext('.local/eval-voice', { headless: true });
const page = await context.newPage();
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
page.on('pageerror', e => console.log('PAGEERROR', e.message));
try {
  await page.goto('http://localhost:4173');
  await page.evaluate(async () => { for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister(); });
  await page.goto('about:blank');
  await page.goto('http://localhost:4173');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.locator('#downloads').click();
  await page.waitForFunction(() => /Instalada|Whisper Tiny/.test(document.querySelector('#voice-download-status').textContent));
  if (!(await page.locator('#voice-download-status').innerText()).includes('Instalada')) await page.locator('#install-voice').click();
  const timer = setInterval(async () => { try { console.log(await page.locator('#voice-download-status').innerText()); } catch {} }, 15000);
  try { await page.waitForFunction(() => document.querySelector('#voice-download-status').textContent.includes('Instalada'), null, { timeout: 240000 }); }
  finally { clearInterval(timer); }
  console.log('Voice installed');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  const audioBytes = [...await readFile('.local/voz-prueba.wav')];
  const result = await page.evaluate(async bytes => {
    const audioContext = new AudioContext();
    const buffer = await audioContext.decodeAudioData(new Uint8Array(bytes).buffer);
    const resample = new OfflineAudioContext(1, Math.ceil(buffer.duration * 16000), 16000);
    const source = resample.createBufferSource(); source.buffer = buffer; source.connect(resample.destination); source.start();
    const audio = (await resample.startRendering()).getChannelData(0);
    await audioContext.close();
    const worker = new Worker(new URL('assets/speech-worker.js', document.baseURI), { type: 'module' });
    try {
      return await new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) => { if (data.type === 'transcript') resolve(data.text); if (data.type === 'error') reject(Error(data.message)); };
        worker.onerror = e => reject(Error(e.message));
        worker.postMessage({ type: 'transcribe', offline: true, audio });
      });
    } finally { worker.terminate(); }
  }, audioBytes);
  console.log('Offline transcript:', result);
  if (!/luc[ií]a/i.test(result) || !/cali/i.test(result)) throw Error('The offline transcript did not preserve the spoken names.');
} finally { await context.close(); }
