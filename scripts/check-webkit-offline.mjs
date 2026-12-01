import { webkit } from '@playwright/test';
import { spawn } from 'node:child_process';
for (const isolated of [false, true]) {
  const port = isolated ? 4185 : 4184;
  const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port), NO_ISOLATION: isolated ? '' : '1' }, windowsHide: true });
  await new Promise(resolve => server.stdout.once('data', resolve));
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${port}`);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    console.log({ isolated, controller: await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL) });
    server.kill();
    await new Promise(resolve => server.once('exit', resolve));
    try { await page.reload(); console.log('SERVER STOPPED: reload passed', await page.title()); } catch (e) { console.log('SERVER STOPPED: reload failed', e.message); }
  } finally { server.kill(); await browser.close(); }
}
