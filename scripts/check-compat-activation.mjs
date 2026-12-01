import { webkit } from '@playwright/test';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const browser = await webkit.launch();
try {
  const page = await browser.newPage({ viewport: { width: 440, height: 956 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:4224/#virtual');
  await page.locator('#file').setInputFiles(path.resolve('.local/qwen3-4b-q4.gguf'));
  await page.locator('#start').click();
  await page.locator('#status').filter({ hasText: /^Prueba terminada$/ }).waitFor({ timeout: 180000 });
  const report = JSON.parse(await page.locator('#report').textContent());
  await writeFile('.local/compat-webkit-activation.json', JSON.stringify({ ...report, errors }, null, 2));
  await page.screenshot({ path: '../ACTIVACION-WEBKIT-2026-10-09.png' });
  assert.equal(report.results.length, 2);
  for (const row of report.results) {
    assert.equal(row.error, undefined);
    assert.equal(row.loaded, true);
    assert.equal(row.answer.trim(), 'listo');
  }
  assert.deepEqual(errors, []);
  console.log(JSON.stringify(report.results.map(({ warmup, loadMs, totalMs, answer }) => ({ warmup, loadMs, totalMs, answer })), null, 2));
} finally { await browser.close(); }
