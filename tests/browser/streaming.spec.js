import { test, expect } from '@playwright/test';
import { build } from 'esbuild';

const bundle = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'esm', write: false, platform: 'browser', plugins: [{
  name: 'controlled-engine',
  setup(builder) {
    builder.onLoad({ filter: /[\\/]src[\\/]engine\.js$/ }, () => ({ contents: `
export class LocalEngine extends EventTarget {
  constructor() { super(); window.fixtureEngine = this; this.status = 'idle'; }
  async installed() { return []; }
  async downloadedBytes() { return 0; }
  async retiredBytes() { return 0; }
  async answer(thread, index, { signal, onToken, onProgress }) {
    signal.throwIfAborted();
    this.calls = (this.calls || 0) + 1;
    this.status = 'loading';
    this.dispatchEvent(new CustomEvent('state', { detail: { status: 'loading' } }));
    this.token = onToken; this.progress = onProgress;
    try { return await new Promise((resolve, reject) => {
      this.finish = resolve;
      signal.addEventListener('abort', () => { this.cancelled = true; reject(signal.reason); }, { once: true });
    }); } finally { this.status = 'ready'; }
  }
}` }));
  },
}] });

test('stop stays usable during recovery; streaming preserves history and sanitizes new text', async ({ page }) => {
  // Real app and controls; only the inference engine is a deterministic fixture.
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  await page.locator('#input').fill('Mensaje para la prueba');
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Detener respuesta', exact: true })).toBeEnabled();
  // Stop is available before persistence finishes and the engine starts.
  await page.waitForFunction(() => typeof window.fixtureEngine?.progress === 'function');
  await page.evaluate(() => {
    window.originalUserNode = document.querySelector('.message.user');
    window.fixtureEngine.progress({ processed: 25, total: 100 });
  });
  await expect(page.locator('#compose-status')).toHaveText('Leyendo contexto · 25 %');
  await page.evaluate(() => window.fixtureEngine.progress({ processed: 13, total: 100 }));
  await expect(page.locator('#compose-status')).toHaveText('Leyendo contexto · 25 %');
  await page.evaluate(() => window.fixtureEngine.token('Texto **seguro** [enlace](https://example.com) <img src=x onerror=alert(1)>'));
  await expect(page.locator('.assistant .message-body strong')).toHaveText('seguro');
  await expect(page.locator('.assistant .message-body img')).toHaveCount(0);
  await expect(page.locator('.assistant .message-body a')).toHaveAttribute('rel', 'noopener noreferrer');
  expect(await page.evaluate(() => document.querySelector('.message.user') === window.originalUserNode)).toBe(true);
  await page.getByRole('button', { name: 'Detener respuesta', exact: true }).click();
  await expect(page.locator('.message-meta')).toContainText('Detenida');
  expect(await page.evaluate(() => window.fixtureEngine.cancelled)).toBe(true);
  await expect(page.getByRole('button', { name: 'Enviar mensaje', exact: true })).toBeEnabled();
});

test('send reserves the response before storage completes and a rapid stop cannot append another turn', async ({ page }) => {
  await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
  const immediate = await page.evaluate(() => {
    const input = document.querySelector('#input'), form = document.querySelector('#composer');
    input.value = 'Primera peticion';
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const state = { label: document.querySelector('#send').getAttribute('aria-label'), answers: document.querySelectorAll('.message.assistant').length };
    input.value = 'Borrador siguiente';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return state;
  });
  expect(immediate).toEqual({ label: 'Detener respuesta', answers: 1 });
  await expect(page.locator('.message-meta')).toContainText('Detenida');
  await expect(page.locator('.message.user')).toHaveCount(1);
  await expect(page.locator('#input')).toHaveValue('Borrador siguiente');
  expect(await page.evaluate(() => window.fixtureEngine.calls || 0)).toBe(0);
  await page.reload();
  await expect(page.locator('.message.user')).toHaveCount(1);
  await expect(page.locator('.message.assistant')).toHaveCount(1);
  await expect(page.locator('.message-meta')).toContainText('Detenida');
});

for (const event of ['pagehide', 'visibilitychange']) {
  test(`${event} checkpoints the latest partial text inside the save throttle`, async ({ page }) => {
    await page.route('**/assets/main.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-ready', 'true');
    await page.locator('#input').fill('Peticion para comprobar persistencia');
    await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
    await page.waitForFunction(() => typeof window.fixtureEngine?.token === 'function');
    await page.evaluate(event => {
      window.fixtureEngine.token('Primera parte');
      window.fixtureEngine.token('Primera parte y continuacion reciente');
      if (event === 'visibilitychange') {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
        document.dispatchEvent(new Event(event));
        delete document.visibilityState;
      } else window.dispatchEvent(new Event(event));
    }, event);
    await expect.poll(() => page.evaluate(() => new Promise((resolve, reject) => {
      const open = indexedDB.open('guardian-v2', 3);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const request = db.transaction('threads').objectStore('threads').getAll();
        request.onsuccess = () => { db.close(); resolve(request.result.flatMap(t => t.messages).find(m => m.pending)?.content); };
        request.onerror = () => { db.close(); reject(request.error); };
      };
    }))).toBe('Primera parte y continuacion reciente');
    await page.reload();
    await expect(page.locator('.assistant .message-body')).toHaveText('Primera parte y continuacion reciente');
    await expect(page.locator('.message-meta')).toContainText('Detenida');
  });
}
