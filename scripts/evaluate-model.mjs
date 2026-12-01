import { chromium, webkit } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { MODELS } from '../src/catalog.js';
const kind = process.argv[2] || 'chromium';
const model = MODELS.find(m => m.id === process.argv[3]) || MODELS[0];
let originServer;
if (kind === 'webkit') {
  originServer = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '4188' }, windowsHide: true });
  await new Promise(resolve => originServer.stdout.once('data', resolve));
}
const origin = kind === 'webkit' ? 'http://localhost:4188' : 'http://localhost:4173';
const context = await (kind === 'webkit' ? webkit : chromium).launchPersistentContext(`.local/eval-${kind}${model.id === 'qwen3-06' ? '' : '-' + model.id}`, { headless: true, viewport: { width: 1280, height: 900 } });
let fixtureServer;
if (process.argv.includes('--fixture')) {
  fixtureServer = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': model.bytes, 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }); createReadStream(`.local/${model.id}.gguf`).pipe(res); });
  await new Promise(resolve => fixtureServer.listen(4187, '127.0.0.1', resolve));
  await context.addInitScript(({ remote, local }) => { const original = window.fetch.bind(window); window.fetch = (input, options) => original(input === remote ? local : input, options); }, { remote: model.url, local: 'http://127.0.0.1:4187/model.gguf' });
}
const page = await context.newPage();
page.on('pageerror', e => console.log('PAGEERROR', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.goto(origin);
await page.evaluate(async () => { for (const registration of await navigator.serviceWorker.getRegistrations()) await registration.unregister(); });
await page.goto('about:blank');
await page.goto(origin);
if (await page.locator('#update-banner').isVisible()) { await page.locator('#update-app').click(); await page.waitForLoadState('load'); }
await page.locator('#model-status').click();
console.log('Installing/activating model in', kind);
const modelButton = page.locator(`[data-model="${model.id}"]`);
if (await modelButton.isEnabled()) await modelButton.click();
const progressTimer = setInterval(async () => { try { console.log('Progress:', await page.locator('#download-progress p').innerText()); } catch {} }, 15000);
await page.waitForFunction(name => document.querySelector('#model-status').textContent.includes(name), model.name, { timeout: 600000 }).catch(async e => { clearInterval(progressTimer); console.log(await page.locator('body').innerText()); await context.close(); fixtureServer?.close(); throw e; });
clearInterval(progressTimer);
console.log('Model active');
await page.getByRole('button', { name: 'Cerrar descargas' }).click();
const results = [];
async function ask(prompt) {
  const count = await page.locator('.message.assistant').count();
  const start = Date.now();
  await page.locator('#input').fill(prompt);
  await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
  await page.waitForFunction(n => document.querySelectorAll('.message.assistant .message-actions').length > n, count, { timeout: 240000 });
  const answer = await page.locator('.message.assistant .message-body').last().innerText();
  const result = { prompt, answer, ms: Date.now() - start };
  results.push(result); console.log(JSON.stringify(result));
}
try {
  await ask('Hola, me llamo Lucía. Responde en una frase.');
  await ask('Mi hermano se llama Mateo y vive en Cali. ¿Cómo se llama mi hermano?');
  await ask('Perdón, me equivoqué: mi hermano se llama Diego. ¿Cómo se llama ahora?');
  await ask('Cambio de tema: explica en dos frases por qué llueve.');
  await ask('¿Cómo me llamo yo y cómo se llama mi hermano?');
  await page.locator('#file-input').setInputFiles({ name: 'proyecto.txt', mimeType: 'text/plain', buffer: Buffer.from('Proyecto Jacaranda. El responsable es Camilo. Presupuesto total: 350 pesos. Fecha de entrega: 18 de octubre.') });
  await page.waitForFunction(() => document.querySelector('#pending-files').textContent.includes('proyecto.txt'));
  await ask('Según el archivo, ¿cuál es el presupuesto y quién es el responsable?');
  await context.setOffline(true);
  console.log('Network disabled');
  await ask('¿Qué ciudad mencioné antes? Responde brevemente.');
  if (originServer) { await context.setOffline(false); originServer.kill(); await new Promise(resolve => originServer.once('exit', resolve)); originServer = null; console.log('Origin server stopped for WebKit offline reload'); }
  await page.reload();
  await page.waitForFunction(name => document.querySelector('#model-status').textContent.includes(name), model.name, { timeout: 180000 });
  await ask('¿Cómo se llama mi hermano?');
  await page.screenshot({ path: `.local/${kind}-model.png`, fullPage: true });
} finally {
  await mkdir('.local', { recursive: true });
  await writeFile(`.local/evaluation-${kind}-${model.id}.json`, JSON.stringify(results, null, 2));
  await context.close();
  fixtureServer?.close();
  originServer?.kill();
}
