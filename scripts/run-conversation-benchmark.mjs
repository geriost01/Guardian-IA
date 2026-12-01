import { chromium } from '@playwright/test';
import path from 'node:path';
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  await page.goto(`http://127.0.0.1:4217/${['sampling','holdout','nativeidentity','native','memory','identity','prefix','anchor','quality'].includes(process.env.EXPERIMENT) ? '#' + process.env.EXPERIMENT : ''}`);
  await page.locator('#file').setInputFiles(path.resolve('.local/qwen3-4b-q4.gguf'));
  await page.locator('#start').click();
  const timer = setInterval(async () => console.log(await page.locator('#status').textContent().catch(()=>'')),30000);
  try {
    await page.waitForFunction(() => {
      const text = document.getElementById('report').textContent;
      if (!text) return false;
      const report = JSON.parse(text);
      return report.completed || report.error;
    },null,{timeout:1800000});
    const report = JSON.parse(await page.locator('#report').textContent());
    console.log(JSON.stringify(report,null,2));
    if(report.error) throw Error(report.error);
  } finally {clearInterval(timer);}
} finally {await browser.close();}
