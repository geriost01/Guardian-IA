import { chromium, webkit } from '@playwright/test';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { MODULES } from '../src/catalog.js';

const referencePack = JSON.parse(await readFile('guardian-verified-references.json', 'utf8'));

const origin = (process.env.GUARDIAN_PRODUCTION_ORIGIN || 'https://guardian-534.pages.dev').replace(/\/+$/, '');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const release = JSON.parse(await readFile('dist/release.json', 'utf8'));
const files = await readdir('dist', { recursive: true, withFileTypes: true });
let checked = 0;
for (const file of files) {
  if (!file.isFile() || file.name === '_headers') continue;
  const local = `${file.parentPath}/${file.name}`;
  const relative = local.replaceAll('\\', '/').replace(/^dist\//, '');
  const response = await fetch(`${origin}/${relative}`);
  assert(response.ok, `${relative}: HTTP ${response.status}`);
  assert.equal(sha(new Uint8Array(await response.arrayBuffer())), sha(await readFile(local)), relative);
  checked++;
}
console.log(`Production: ${checked} files match local SHA-256.`);

for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const response = await page.goto(origin);
    assert.equal(response.headers()['cross-origin-opener-policy'], 'same-origin');
    assert.equal(response.headers()['cross-origin-embedder-policy'], 'require-corp');
    assert.match(response.headers()['content-security-policy'], /wasm-unsafe-eval/);
    await page.waitForFunction(() => document.body.dataset.ready === 'true');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await page.locator('#model-status').click();
    assert.equal(await page.locator('#model-list [data-model]').count(), 1);
    assert.match(await page.locator('#model-list').innerText(), /Qwen3 · 4B Instruct/);
    assert.equal(await page.locator('#module-list button').count(), 0);
    assert.match(await page.locator('#module-list').innerText(), /Incluido en la aplicación/);
    await page.getByRole('button', { name: 'Cerrar descargas', exact: true }).click();
    if (name === 'chromium') {
      const onlineHeaders = await page.evaluate(async () => {
        const response = await fetch('./runtime/model-headers.bin');
        return { ok: response.ok, bytes: (await response.arrayBuffer()).byteLength };
      });
      assert.equal(onlineHeaders.ok, true, 'Model headers are available before going offline');
      assert(onlineHeaders.bytes > 0, 'Model header cache is not empty');
      await context.setOffline(true);
      await page.reload();
      await page.waitForFunction(() => document.body.dataset.ready === 'true');
      const cachedHeaders = await page.evaluate(async () => {
        const response = await fetch('./runtime/model-headers.bin');
        const bytes = await response.arrayBuffer();
        return { ok: response.ok, bytes: bytes.byteLength,
          sha256: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('') };
      });
      const layout = JSON.parse(await readFile('model-layout/layout.json', 'utf8'));
      assert.equal(cachedHeaders.ok, true);
      assert.equal(cachedHeaders.sha256, layout.headersSHA256, 'Safari split headers are available offline');
      await page.locator('#input').fill('2 + 3 * 4');
      await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('#messages')?.textContent.includes('= 14'));
      await page.locator('#input').fill('Resuelve x^2-5*x+6=0');
      await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
      await page.waitForFunction(() => document.querySelector('#messages')?.textContent.includes('x = 3'));
      await page.locator('#input').fill('Solve the equation: 7*x-9=26');
      await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
      await page.waitForFunction(() => {
        const text = document.querySelector('#messages')?.textContent || '';
        return text.includes('Solutions for') && text.includes('x = 5');
      });
      await page.locator('#input').fill('Convert 72 km/h to m/s');
      await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
      await page.waitForFunction(() => /20 m\s*\/\s*s/.test(document.querySelector('#messages')?.textContent || ''));
      const entries = await page.evaluate(async () => fetch('./knowledge/base.json').then(r => r.json()));
      const sources = [...new Set(entries.map(e => e.source).filter(Boolean))].sort();
      const expected = [...new Set([...MODULES.map(m => m.name), ...referencePack.entries.map(e => e.source)])].sort();
      assert.deepEqual(sources, expected, 'All reference modules are bundled offline');
      for (const reference of referencePack.entries) {
        assert.deepEqual(entries.find(e => e.id === reference.id), reference);
      }
      console.log('Production Chromium: offline reload and calculation passed.');
    }
    await context.setOffline(true);
    await page.locator('#model-status').click();
    const diagnosticDownload = page.waitForEvent('download');
    await page.locator('#storage-diagnostic').click();
    const diagnostic = JSON.parse(await readFile(await (await diagnosticDownload).path(), 'utf8'));
    assert.equal(diagnostic.connectivity.online, false, `${name}: offline diagnostic state`);
    assert.equal(diagnostic.connectivity.shellVersion, release.version, `${name}: cached shell version`);
    assert.equal(diagnostic.connectivity.shellCached, true, `${name}: all shell files cached offline`);
    assert.equal(diagnostic.connectivity.shellCachedAssets, release.coreAssets, `${name}: complete offline shell`);
    console.log(`Production ${name}: offline diagnostic confirms ${release.coreAssets} cached shell files.`);
    await context.setOffline(false);
    await page.screenshot({ path: `.local/production-${name}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    console.log(`Production ${name}: startup, security headers and mobile layout passed.`);
  } finally { await browser.close(); }
}
