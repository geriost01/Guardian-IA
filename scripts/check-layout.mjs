import { webkit, devices } from '@playwright/test';
const b = await webkit.launch();
const p = await b.newPage({ ...devices['iPhone 13'] });
await p.goto('http://localhost:4173');
await p.locator('#input').fill('Hola');
await p.locator('#send').click();
console.log(await p.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth, bad: [...document.querySelectorAll('body *')].map(e => ({ tag: e.tagName, id: e.id, cls: e.className.baseVal ?? e.className, left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right, width: e.getBoundingClientRect().width })).filter(e => e.right > innerWidth + 1) })));
await p.screenshot({ path: '.local/layout.png', fullPage: true });
await b.close();
