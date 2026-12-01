import http from 'node:http';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { chromium, webkit } from '@playwright/test';
import { MODELS } from '../src/catalog.js';

const bundle = await build({ stdin: { resolveDir: process.cwd(), contents: `
import { downloadResumable } from './src/resumable-download.js';
import { BlobVault } from './src/blob-vault.js';
window.liveResume = { downloadResumable, BlobVault };` }, bundle: true, format: 'esm', write: false });
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/fixture.js') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(bundle.outputFiles[0].text);
  } else {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><title>Live resume check</title><script type="module" src="/fixture.js"></script>');
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
try {
  for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
    const browser = await type.launch();
    try {
      const page = await browser.newPage();
      await page.goto(origin);
      const rows = [];
      for (let step = 0; step < 3; step++) {
        await page.waitForFunction(() => !!window.liveResume);
        const row = await page.evaluate(async ({ model, step }) => {
          const { downloadResumable, BlobVault } = window.liveResume;
          const vault = new BlobVault(), key = 'real-network-resume';
          const before = (await vault.get('files', key))?.size || 0;
          const controller = new AbortController(), requests = [];
          let error;
          try {
            await downloadResumable(model, key, {
              vault, signal: controller.signal, blockSize: 256 * 1024,
              fetcher: async (url, options) => {
                const response = await fetch(url, options);
                requests.push({ status: response.status, range: response.headers.get('content-range'), requested: options.headers.Range || null });
                return response;
              },
              onProgress: saved => { if (saved >= before + 256 * 1024) controller.abort(); },
            });
          } catch (e) { error = { name: e.name, message: e.message }; }
          const after = await vault.get('files', key);
          return { step, before, after: after?.size, complete: after?.complete, requests, error };
        }, { model: MODELS[0], step });
        rows.push(row);
        assert.equal(row.error?.name, 'AbortError', JSON.stringify(row));
        // Cancellation can also commit the remainder of the current network chunk.
        assert(row.after >= row.before + 256 * 1024, JSON.stringify(row));
        assert.equal(row.complete, false);
        await page.reload();
      }
      console.log(JSON.stringify({ browser: name, rows }, null, 2));
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
