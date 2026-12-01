import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { MODULES } from '../../src/catalog.js';
const referencePack = JSON.parse(await readFile(new URL('../../guardian-verified-references.json', import.meta.url), 'utf8'));
let offlineServer;
test.afterEach(() => { offlineServer?.kill(); offlineServer = null; });
test('chat, persistence, modules, attachments and offline reload', async ({ page, context }, info) => {
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.mathWorkersStarted = 0;
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        super(url, options);
        if (String(url).includes('math-worker.js')) window.mathWorkersStarted++;
      }
    };
  });
  if (info.project.name === 'webkit-mobile') {
    offlineServer = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4186' }, windowsHide: true });
    await new Promise(resolve => offlineServer.stdout.once('data', resolve));
  }
  await page.goto(info.project.name === 'webkit-mobile' ? 'http://localhost:4186/' : '/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://guardian-534.pages.dev/');
  await expect(page.locator('#empty')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.locator('#offline-status')).toHaveText('Aplicación guardada', { timeout: 10000 });
  const shellCache = await page.evaluate(async () => {
    const release = await fetch('./release.json').then(response => response.json());
    const cacheName = `guardian-shell-v2-${release.version}`;
    const paths = (await caches.open(cacheName).then(cache => cache.keys()))
      .map(request => new URL(request.url).pathname);
    return { coreBytes: release.coreBytes, paths };
  });
  expect(shellCache.coreBytes).toBeLessThan(4 * 1024 * 1024);
  expect(shellCache.paths).toContain('/index.html');
  expect(shellCache.paths.some(path => path.startsWith('/runtime/'))).toBe(false);
  const lazyAssetStatus = await page.evaluate(async () => (await fetch('./runtime/pdf.worker.min.mjs')).status);
  expect(lazyAssetStatus).toBe(200);
  const lazyRuntimeCached = await page.evaluate(async () => {
    const cache = await caches.open('guardian-runtime-v1');
    return (await cache.keys()).some(request => new URL(request.url).pathname.endsWith('/runtime/pdf.worker.min.mjs'));
  });
  expect(lazyRuntimeCached).toBe(true);
  await page.screenshot({ path: `test-results/${info.project.name}-empty.png`, fullPage: true });
  await page.locator('#input').fill('2 + 3 * 4');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body')).toHaveText('2 + 3 * 4 = 14');
  await page.locator('#file-input').setInputFiles({ name: 'presupuesto.txt', mimeType: 'text/plain', buffer: Buffer.from('Proyecto Jacaranda. Presupuesto: 350 pesos.') });
  await expect(page.locator('#pending-files')).toContainText('presupuesto.txt');
  await page.locator('#input').fill('Lee mi archivo');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.message-attachments')).toContainText('presupuesto.txt');
  if (info.project.use.isMobile) await page.locator('#menu').click();
  await page.locator('#downloads').click();
  await expect(page.locator('#model-list [data-model]')).toHaveCount(1);
  await expect(page.locator('#model-list')).toContainText('Qwen3 · 4B Instruct');
  await expect(page.locator('#install-banner span')).toContainText('2.50 GB');
  await expect(page.locator('#module-list .module-row')).toHaveCount(7);
  await expect(page.locator('#module-list')).toContainText('Incluido en la aplicación');
  await expect(page.locator('#module-list button')).toHaveCount(0);
  await expect(page.locator('#storage-meter')).toContainText('no representa el espacio libre total del equipo');
  expect(await page.locator('#downloads-dialog').evaluate(dialog => dialog.scrollWidth <= dialog.clientWidth)).toBe(true);
  expect(await page.locator('[data-model]').evaluate(button => {
    const b = button.getBoundingClientRect(), p = button.closest('.model-card').getBoundingClientRect();
    return b.left >= p.left && b.right <= p.right;
  })).toBe(true);
  await page.screenshot({ path: `test-results/${info.project.name}-downloads.png`, fullPage: true });
  await page.getByRole('button', { name: 'Cerrar descargas' }).click();
  if (await page.locator('#scrim').isVisible()) await page.locator('#scrim').click({ position: { x: 350, y: 300 } });
  await page.screenshot({ path: `test-results/${info.project.name}-chat.png`, fullPage: true });
  // Windows WebKit's network emulation fails before dispatching to service workers.
  // Stop the actual origin server instead: a stronger check that no shell request is needed.
  if (offlineServer) { offlineServer.kill(); await new Promise(resolve => offlineServer.once('exit', resolve)); offlineServer = null; }
  else await context.setOffline(true);
  await page.reload();
  const offlineRuntime = await page.evaluate(async () => {
    const cached = await fetch('./runtime/pdf.worker.min.mjs').then(response => response.ok);
    const runtimeCache = await caches.open('guardian-runtime-v1');
    const notYetUsed = (await runtimeCache.keys()).some(request =>
      new URL(request.url).pathname.endsWith('/runtime/ocr/worker.min.js'));
    return { cached, notYetUsed };
  });
  expect(offlineRuntime).toEqual({ cached: true, notYetUsed: false });
  const bundled = await page.evaluate(() => fetch('./knowledge/base.json').then(r => r.json()));
  expect(new Set(bundled.map(e => e.source).filter(Boolean))).toEqual(new Set([...MODULES.map(m => m.name), ...referencePack.entries.map(e => e.source)]));
  for (const reference of referencePack.entries) {
    const installedReference = bundled.find(e => e.id === reference.id);
    expect(installedReference).toEqual(reference);
  }
  await expect(page.locator('.message-attachments')).toContainText('presupuesto.txt');
  await page.locator('#input').fill('12 / 4');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toHaveText('12 / 4 = 3');
  await page.locator('#input').fill('Resuelve x^2-5*x+6=0');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toContainText('x = 2', { timeout: 15000 });
  await expect(page.locator('.assistant .message-body').last()).toContainText('x = 3');
  await page.locator('#input').fill('Convierte 90 km/h a m/s');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toContainText('25 m / s', { timeout: 15000 });
  await page.locator('#input').fill('Solve the equation: 3*x+2=20');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toContainText('Solutions for', { timeout: 15000 });
  await expect(page.locator('.assistant .message-body').last()).toContainText('x = 6');
  await page.locator('#input').fill('Convert 108 km/h to m/s');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toContainText('30 m / s', { timeout: 15000 });
  expect(await page.evaluate(() => window.mathWorkersStarted)).toBe(1);
  await page.locator('#input').fill('quemaduras');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.assistant .message-body').last()).toContainText('quemadura térmica leve');
  await expect(page.locator('.assistant .message-body').last()).toContainText('dificultad respiratoria');
  await expect(page.locator('.assistant .message-body').last()).not.toContainText('radiador');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
test('malformed old storage cannot stop startup; HTML is inert', async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem('guardian_chat_threads_v51', '{broken'));
  await page.goto('/');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#input').fill('<img src=x onerror=alert(1)>');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.locator('.user .message-body')).toHaveText('<img src=x onerror=alert(1)>');
  expect(await page.locator('.user .message-body img').count()).toBe(0);
});

test('reload recovers partial replies and unanswered requests with a working retry', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  for (const partial of [false, true]) {
    await page.evaluate(async partial => {
      const request = indexedDB.open('guardian-v2', 3);
      const database = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const tx = database.transaction(['threads', 'settings'], 'readwrite');
      const messages = [{ id: 'question', role: 'user', content: '12 / 4' }];
      if (partial) messages.push({ id: 'answer', role: 'assistant', content: 'Texto parcial conservado.', pending: true });
      tx.objectStore('threads').put({ id: 'recovery-fixture', title: 'Recovery fixture', updatedAt: Date.now(), messages });
      tx.objectStore('settings').put({ id: 'active-thread', value: 'recovery-fixture' });
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); });
      database.close();
    }, partial);
    await page.reload();
    await expect(page.locator('.assistant .message-body')).toHaveText(partial ? 'Texto parcial conservado.' : 'Respuesta detenida.');
    await expect(page.locator('.message-meta')).toContainText('Detenida');
    await page.getByRole('button', { name: 'Volver a responder', exact: true }).click();
    await expect(page.locator('.assistant .message-body')).toHaveText('12 / 4 = 3');
    await expect(page.locator('.user')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('.assistant .message-body')).toHaveText('12 / 4 = 3');
    await expect(page.locator('.message-meta')).not.toContainText('Detenida');
  }
});
