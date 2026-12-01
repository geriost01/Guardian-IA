import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { MODELS } from '../src/catalog.js';
const provenance = {
  release: JSON.parse(await readFile('dist/release.json', 'utf8')),
  engineSha256: createHash('sha256').update(await readFile('src/engine.js')).digest('hex'),
  bundleSha256: createHash('sha256').update(await readFile('dist/assets/main.js')).digest('hex'),
};
const model = MODELS.find(m => m.id === (process.argv[2] || MODELS[0].id));
assert(model, 'Unknown model');
const holdout = process.argv.includes('--holdout');
const offline = process.argv.includes('--offline');
const tag = process.env.EVAL_TAG || '';
assert(/^[a-z0-9-]*$/.test(tag), 'Invalid evaluation tag');
const output = `.local/conversation-quality-${model.id}${tag ? `-${tag}` : ''}${offline ? '-offline' : holdout ? '-holdout' : ''}.json`;
const existingReport = await readFile(output).then(() => true).catch(error => {
  if (error.code === 'ENOENT') return false;
  throw error;
});
assert(!existingReport, 'Evaluation report already exists; choose a new EVAL_TAG instead of overwriting actual answers');

const scenarios = [
  { name: 'coloquial-correcciones', prompts: [
    'Hola, soy Andres. A mi hermana le digo Mona, pero se llama Valentina. Vivimos en Pereira. Confirmame los datos en una frase.',
    'Ojo, me enrede: yo vivo en Manizales; ella sigue en Pereira. Dime quien vive en cada ciudad, sin inventar mas.',
    'Y la Mona, como se llama de verdad y donde vive? Responde en una frase.',
  ] },
  { name: 'negaciones-preferencias', prompts: [
    'No tomo cafe ni leche. Me gustan el te y la avena preparada con agua. Dame una sola bebida para el desayuno y explica por que en una frase.',
    'Ahora tampoco quiero te. Cual de las opciones que mencione queda? Responde en una frase.',
  ] },
  { name: 'edicion-seguimiento', prompts: [
    'Escribe un mensaje breve a Paula para decirle que llego 15 minutos tarde a nuestra reunion de las 3. No inventes una excusa.',
    'Hazlo mas informal y cambia el retraso a 10 minutos. Solo el mensaje, sin explicaciones.',
  ] },
  { name: 'cambio-de-tema', prompts: [
    'Mi perro se llama Bruno. Mi presupuesto para su cama es 80 pesos. Repite esos dos datos en una frase.',
    'Ahora otro tema: explica por que flota el hielo en agua, en dos frases sencillas.',
    'Volviendo a lo anterior, como se llama mi perro y cual es el presupuesto? Solo esos datos.',
  ] },
];

const unseenScenarios = [
  { name: 'acompanamiento-coloquial', prompts: [
    'Hoy todo me salio torcido y estoy mamado. No quiero una lista de consejos, solo conversar un ratico. Responde corto.',
    'Fue una bobada: me equivoque frente a mis companeros y siento que quede como un zapato. Tu como lo ves?',
    'Bueno, ahora si dame una sola idea para hablar con ellos manana, sin sonar dramatico.',
  ] },
  { name: 'construccion-incompleta', prompts: [
    'Tengo piezas sueltas de LEGO y quiero armar algo que se mueva, pero no tengo manual. Que necesitas saber para orientarme? Preguntame una cosa primero.',
    'Tengo cuatro ruedas iguales, dos ejes y una placa larga. Nada de motores. Sugiere algo sencillo en tres pasos.',
    'Uy, uno de los ejes esta roto. Como cambiarias la idea sin comprar nada?',
  ] },
  { name: 'cocina-con-restricciones', prompts: [
    'Tengo arroz ya cocido, tomate y cebolla. No tengo huevos, aceite ni queso. Sugiere una comida usando solo lo que dije, sin anadir ingredientes.',
    'Mejor no usemos cebolla porque a mi invitada no le gusta. Ajusta la idea en una frase.',
  ] },
  { name: 'incertidumbre-y-cambio', prompts: [
    'Que dice la segunda pagina del contrato que no te he enviado todavia? Se concreto.',
    'Era para probarte. Cambiemos: inventa un titulo divertido para una tienda que solo vende paraguas.',
    'Hazlo menos chistoso y mas elegante. Solo un nombre.',
  ] },
];
const colloquialScenarios = [
  { name: 'mensaje-mal-escrito-con-correccion', prompts: [
    'ola me yamo lina y coso bolsos. mi primo hugo vende pan. quien ase q? cortico',
    'corrijo: mi primo se yama nico. escribe por el: hoy no vendo. solo la frase',
    'Back to our conversation: what do I do, and what does my cousin do? One sentence.',
  ] },
  { name: 'coloquial-seguimiento', prompts: [
    'ola, me yamo sara. mi pana vende arepas. kien vende arepas y como me yamo? responde cortico',
    'La que siembro es albahaca, no menta. Dime quién vende y qué siembro, en una frase.',
  ] },
  { name: 'nombre-propio-literal', prompts: [
    'Mi perro se llama Cortico y mi gata Nube. Como se llama cada mascota?',
  ] },
];
const allocation = process.argv.includes('--allocation');
const mobile = allocation || process.argv.includes('--mobile');
const transfer = process.argv.includes('--transfer');
const interrupted = process.argv.includes('--interrupted');
const offlineScenarios = interrupted ? [{ name: 'continuidad-tras-detener', interruptFirst: true, prompts: [
  'Inventa cuatro nombres para un club de lectura. Para cada nombre escribe un parrafo de explicacion, con el nombre al principio. No uses nombres de personas reales.',
  'Repite exactamente el primer nombre que acabas de proponer. Solo ese nombre, sin inventar otro.',
] }] : transfer ? [
  { name: 'perspectiva-y-cambio-reservado', prompts: [
    'Soy Elisa, trabajo en una panaderia. Mi primo Mauro estudia dibujo. Confirma quien hace cada cosa en una frase.',
    'Escribe de mi parte un mensaje a Mauro: manana salgo a las seis. Solo el mensaje.',
    'Terminemos la redaccion. Quien trabaja en la panaderia, tu o yo? Y que estudia mi primo? Responde corto.',
  ] },
  { name: 'regla-corregida-reservada', prompts: [
    'En una biblioteca inventada prestan juegos solo los martes y sabados, de 14 a 18, con tarjeta. Rosa llega el sabado a las 16 con tarjeta. Puede llevarse uno? Una frase.',
    'Me equivoque: llega el domingo. Los demas datos no cambian. Puede llevarselo ahora? Una frase.',
  ] },
] : allocation ? [{ name: 'condicion-intermedia-nueva', prompts: [
  'Organizamos una exposicion. Responde solo "Anotado". ' + 'Estamos comparando las distintas opciones para organizar las mesas. '.repeat(24) + ' La sala reservada es Almendro y caben exactamente 18 asistentes. ' + 'Tambien estamos revisando los materiales necesarios para preparar los carteles. '.repeat(18) + ' Por ahora confirma solo con "Anotado".',
  'Recuérdame el nombre de la sala y su capacidad. Si vienen 21 personas, cuantas tendrian que esperar fuera? Responde brevemente.',
] }] : process.argv.includes('--context') ? [{ name: 'contexto-largo-reservado', prompts: [
  'Voy a describir el plan de una actividad. Por ahora responde solamente "Entendido". ' + 'Estamos comparando varios horarios y materiales para organizar bien la actividad del grupo. '.repeat(30) + ' La decision definitiva es construir una cometa con tela el domingo. No usaremos carton. Recuerda el plan, pero responde solo "Entendido".',
  'Ahora dime que vamos a construir, con que material, que dia y que material descartamos. No propongas otro plan.',
] }] : process.argv.includes('--perspective') ? [{ name: 'perspectiva-nueva', prompts: [
  'Soy Tomas, trabajo de noche y mi hermana Julia estudia de dia. Dime brevemente quien hace cada cosa.',
  'Ahora redacta un mensaje de mi parte para Julia: hoy llegare una hora mas tarde. Solo el mensaje.',
  'Volvamos a nuestra charla: quien trabaja de noche, tu o yo? Y como se llama mi hermana? Responde corto.',
] }] : [{ name: 'recarga-offline', prompts: [
  'Me llamo Daniela y mi proyecto se llama Brisa. Presupuesto 90 pesos. Confirma en una frase.',
  'Corrijo: el presupuesto son 120 pesos. Como me llamo, como se llama el proyecto y cuanto puedo gastar?',
] }];

const context = await chromium.launchPersistentContext(`.local/eval-chromium-${model.id}`, {
  headless: true,
  ...(mobile ? { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}),
});
const results = [];
const page = await context.newPage();
// Keep one live page: closing the last window can terminate persistent Chromium.
for (const restored of context.pages()) if (restored !== page) await restored.close();
if (mobile) await page.setViewportSize({ width: 430, height: 932 });
provenance.viewport = page.viewportSize();
provenance.mobileEmulation = mobile;
page.setDefaultTimeout(180000);
const errors = [];
page.on('pageerror', e => errors.push(e.message));
try {
  console.log('Loading isolated evaluation page.');
  await page.goto('http://localhost:4173');
  await page.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); });
  await page.goto('about:blank');
  await page.goto('http://localhost:4173');
  await page.waitForFunction(() => document.body.dataset.ready === 'true');
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.active, undefined, { timeout: 60000 });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60000 });
  console.log('Active service worker controls the evaluation page.');
  const verifyBundle = async () => {
    const actual = await page.evaluate(async () => {
      const response = await fetch('./assets/main.js');
      const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    });
    assert.equal(actual, provenance.bundleSha256, 'Active service worker must serve the evaluated application bundle');
    return actual;
  };
  provenance.controlledBundleSha256 = await verifyBundle();
  console.log('Controlled application bundle SHA-256 verified.');
  const servedRelease = await page.evaluate(() => fetch('./release.json', { cache: 'no-store' }).then(r => r.json()));
  assert.equal(servedRelease.version, provenance.release.version, 'The browser must load the evaluated release');
  provenance.servedRelease = servedRelease;
  if (mobile) await page.locator('#menu').click();
  await page.locator('#downloads').click();
  await page.locator(`[data-model="${model.id}"]`).waitFor({ state: 'visible' });
  await page.waitForFunction(id => {
    const button = document.querySelector(`[data-model="${id}"]`);
    return button && (!button.disabled || button.textContent === 'Activo');
  }, model.id);
  if (!(await page.locator('#model-status').innerText()).includes(model.name)) {
    const button = page.locator(`[data-model="${model.id}"]`);
    if ((await button.innerText()) !== 'Activo') await button.click();
  }
  const progress = setInterval(async () => { try { console.log(await page.locator('#download-progress').innerText()); } catch {} }, 30000);
  try { await page.waitForFunction(name => document.querySelector('#model-status').textContent.includes(name), model.name, { timeout: 600000 }); }
  finally { clearInterval(progress); }
  await page.getByRole('button', { name: 'Cerrar descargas', exact: true }).click();
  if (offline) {
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 60000 });
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(name => document.querySelector('#model-status').textContent.includes(name), model.name);
    provenance.offlineBundleSha256 = await verifyBundle();
    console.log('Offline reload and model activation completed.');
  }
  for (const scenario of offline ? offlineScenarios : process.argv.includes('--colloquial') ? colloquialScenarios : holdout ? unseenScenarios : scenarios) {
    if (mobile) await page.locator('#menu').click();
    await page.locator('#new-chat').click();
    await page.waitForFunction(() => document.querySelectorAll('.message').length === 0);
    const entry = { name: scenario.name, turns: [] };
    results.push(entry);
    for (const prompt of scenario.prompts) {
      const turn = { prompt, answer: '', status: 'running' };
      entry.turns.push(turn);
      const count = await page.locator('.message.assistant').count();
      const started = Date.now();
      await page.locator('#input').fill(prompt);
      await page.getByRole('button', { name: 'Enviar mensaje', exact: true }).click();
      const intentionalStop = scenario.interruptFirst && entry.turns.length === 1;
      if (intentionalStop) {
        await page.waitForFunction(() => {
          const text = [...document.querySelectorAll('.message.assistant .message-body')].at(-1)?.textContent || '';
          return text.length >= 160 && document.querySelector('#send')?.getAttribute('aria-label') === 'Detener respuesta';
        });
        await page.getByRole('button', { name: 'Detener respuesta', exact: true }).click();
      }
      await page.waitForFunction(n => document.querySelectorAll('.message.assistant .message-actions').length > n, count);
      const answer = await page.locator('.message.assistant .message-body').last().innerText();
      const metadata = await page.locator('.message.assistant').last().innerText();
      if (intentionalStop) assert.match(metadata, /· Detenida/, 'The real streamed answer must have been stopped');
      else assert((await page.locator('.message.assistant .message-meta').last().innerText()).startsWith(model.name), 'A fallback is not a model answer');
      const incomplete = /Limite de respuesta alcanzado|Límite de respuesta alcanzado|· Detenida/.test(metadata);
      const failed = await page.locator('.message.assistant .message-body').last().evaluate(el => el.classList.contains('error-message'));
      Object.assign(turn, { answer, ms: Date.now() - started, status: failed ? 'failed' : intentionalStop ? 'interrupted-intentionally' : incomplete ? 'incomplete' : 'completed' });
      await writeFile(output, JSON.stringify({ model: model.id, provenance, scenarios: results, errors }, null, 2));
      console.log(JSON.stringify({ scenario: scenario.name, ...turn }));
      assert.equal(turn.status, intentionalStop ? 'interrupted-intentionally' : 'completed', 'Unexpected incomplete or failed model response');
    }
    if (mobile) {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 430, 'No horizontal overflow in mobile chat');
      await page.screenshot({ path: `.local/mobile-${tag || model.id}-${scenario.name}.png`, fullPage: true });
    }
  }
} catch (error) {
  errors.push(error.message);
  provenance.failureState = await page.locator('body').innerText({ timeout: 2000 }).catch(() => 'Page unavailable');
  const current = results.at(-1)?.turns.at(-1);
  if (current?.status === 'running') {
    current.status = 'failed';
    current.answer = await page.locator('.message.assistant .message-body').last().innerText({ timeout: 2000 }).catch(() => '');
  }
  throw error;
} finally {
  await writeFile(output, JSON.stringify({ model: model.id, provenance, scenarios: results, errors }, null, 2));
  await context.close();
}
