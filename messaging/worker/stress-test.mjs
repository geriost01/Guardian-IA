import { randomUUID } from "node:crypto";

const baseUrl = (process.env.GUARDIAN_API_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
const origin = process.env.GUARDIAN_WEB_ORIGIN || "https://guardian-534.pages.dev";
const useChrome = process.env.GUARDIAN_STRESS_CHROME === "1";
const compactSync = process.env.GUARDIAN_STRESS_COMPACT === "1";
const totalMessages = Number(process.env.GUARDIAN_STRESS_MESSAGES || 1000);
if (!Number.isSafeInteger(totalMessages) || totalMessages < 1000 || totalMessages % 40 !== 0) {
  throw new Error("GUARDIAN_STRESS_MESSAGES debe ser un entero >= 1000 y divisible por 40.");
}
const concurrentRequestLimit = 50;
const password = `Stress-${randomUUID()}-Clave!`;
const suffix = randomUUID().replaceAll("-", "").slice(0, 10);
const accounts = [
  { username: `stress_${suffix}a`, displayName: "Ana Stress" },
  { username: `stress_${suffix}b`, displayName: "Beto Stress" },
];
const sessions = [];
let chromeBrowser;
let chromePage;
const fixtures = Array.from({ length: totalMessages }, (_, index) => {
  const samples = [
    "ola q mas, todo bn?",
    "te yego el msj? jaja",
    "brb, ya casi llego",
    "u free later?",
    "gracias bro 🙌",
    "¿nos vemos a las 7? 🌙",
    "sorry, I typed that wrong",
    "jajaja sii, de una",
    "can you help me with this?",
    "todo bien parce, thx",
  ];
  return {
    clientMessageId: randomUUID(),
    text: `${samples[index % samples.length]} #${String(index + 1).padStart(4, "0")}`,
  };
});

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function call(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (!chromePage && origin) headers.origin = origin;
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const requestBody = body === undefined ? undefined : JSON.stringify(body);
  let status;
  let text;
  if (chromePage) {
    ({ status, text } = await chromePage.evaluate(async ({ url, method, headers, body }) => {
      const response = await fetch(url, { method, headers, body });
      return { status: response.status, text: await response.text() };
    }, { url: baseUrl + path, method, headers, body: requestBody }));
  } else {
    const response = await fetch(baseUrl + path, { method, headers, body: requestBody });
    status = response.status;
    text = await response.text();
  }
  let data = {};
  if (text) {
    try { data = JSON.parse(text); }
    catch { throw new Error(`${method} ${path}: respuesta no JSON (${status}).`); }
  }
  return { response: { status }, data };
}

async function startChrome() {
  expect(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl), "Chrome de estrés solo admite un Worker local.");
  const { chromium } = await import("@playwright/test");
  chromeBrowser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: process.env.GUARDIAN_STRESS_HEADLESS !== "0",
  });
  const context = await chromeBrowser.newContext({ viewport: { width: 1280, height: 800 } });
  chromePage = await context.newPage();
  await chromePage.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await chromePage.waitForFunction(() => document.body.getAttribute("data-ready") === "true", null, { timeout: 60_000 });
  console.log("Chrome listo: la carga usa el navegador Google Chrome y una sesión temporal de prueba.");
}

async function register(account) {
  const { response, data } = await call("/v1/auth/register", {
    method: "POST", body: { ...account, password },
  });
  expect(response.status === 201, `No se creó ${account.username}: ${response.status} ${data.message || ""}`);
  sessions.push({ ...account, token: data.token });
  return data;
}

async function syncAll(token, initialCursor = 0) {
  let cursor = initialCursor;
  let previousEventId = initialCursor;
  const events = [];
  const maxPages = Math.ceil(totalMessages * 2 / 100) + 20;
  for (let pageNumber = 0; pageNumber < maxPages; pageNumber++) {
    const { response, data } = await call(`/v1/sync?after=${cursor}`, { token });
    expect(response.status === 200, `Sync falló en el cursor ${cursor}: ${response.status}`);
    expect(Array.isArray(data.events) && Number.isSafeInteger(data.cursor), "Sync devolvió una página incompleta.");
    for (const event of data.events) {
      expect(Number.isSafeInteger(event.id) && event.id > previousEventId, "Los IDs de eventos no avanzaron en orden.");
      previousEventId = event.id;
    }
    expect(data.cursor === previousEventId, "El cursor no coincide con el último evento de la página.");
    events.push(...data.events);
    cursor = data.cursor;
    if (!data.hasMore) return { events, cursor, pages: pageNumber + 1 };
    expect(data.events.length > 0, "El servidor indicó más páginas sin devolver eventos.");
  }
  throw new Error(`Sync superó ${maxPages} páginas sin terminar.`);
}

function assertHistory(inbox, account, partner, expectedById, expectedSeqs, expectedStatus) {
  const created = inbox.events.filter(event => event.type === "message.created");
  expect(created.length === totalMessages, `${account.username}: llegaron ${created.length}/${totalMessages} mensajes.`);
  const seen = new Set();
  for (const event of created) {
    const message = event.payload?.message;
    expect(message && expectedById.has(message.clientMessageId), `${account.username}: apareció un mensaje desconocido.`);
    expect(!seen.has(message.clientMessageId), `${account.username}: mensaje duplicado ${message.clientMessageId}.`);
    seen.add(message.clientMessageId);
    const expected = expectedById.get(message.clientMessageId);
    expect(message.text === expected.text, `${account.username}: el texto cambió al sincronizar.`);
    expect(message.conversationId === expected.conversationId, `${account.username}: conversación incorrecta.`);
    expect(message.senderId === expected.senderId, `${account.username}: remitente incorrecto.`);
    expect(Number.isSafeInteger(message.serverSeq) && !expectedSeqs.has(message.serverSeq), `${account.username}: secuencia repetida o inválida.`);
    expectedSeqs.add(message.serverSeq);
    expect(event.payload.conversationTitle === partner.displayName, `${account.username}: nombre de conversación incorrecto.`);
    if (expectedStatus) expect(message.status === expectedStatus, `${account.username}: estado ${message.status}, esperado ${expectedStatus}.`);
  }
  expect(seen.size === totalMessages, `${account.username}: faltan identificadores del historial.`);
}

function assertStatusEvents(events, expectedMessages, conversationId, status, username) {
  const expectedIds = new Set(expectedMessages.map(message => message.clientMessageId));
  const updates = events.filter(event => event.type === "message.status" && event.payload.status === status);
  expect(updates.length === expectedIds.size, `${username}: recibos ${status} ${updates.length}/${expectedIds.size}.`);
  const seen = new Set();
  for (const event of updates) {
    const id = event.payload.clientMessageId;
    expect(expectedIds.has(id), `${username}: recibo ${status} de un mensaje que no envió.`);
    expect(!seen.has(id), `${username}: recibo ${status} duplicado.`);
    expect(event.payload.conversationId === conversationId, `${username}: recibo de otra conversación.`);
    seen.add(id);
  }
  expect(seen.size === expectedIds.size, `${username}: faltan recibos ${status}.`);
}

async function runBatches(batches, send) {
  const results = [];
  for (let offset = 0; offset < batches.length; offset += concurrentRequestLimit) {
    const wave = batches.slice(offset, offset + concurrentRequestLimit);
    results.push(...await Promise.all(wave.map(send)));
  }
  return results;
}

async function run() {
  let completed = false;
  const startedAt = Date.now();
  try {
    if (useChrome) await startChrome();
    const health = await call("/v1/health");
    expect(health.response.status === 200 && health.data.status === "ok", "El Worker local no está saludable.");

    const ana = await register(accounts[0]);
    const beto = await register(accounts[1]);
    const created = await call("/v1/conversations", {
      method: "POST", token: ana.token, body: { username: accounts[1].username },
    });
    expect(created.response.status === 200, "No se pudo abrir la conversación de prueba.");
    const conversationId = created.data.conversation.id;
    const senders = new Map([[ana.user.id, ana.user], [beto.user.id, beto.user]]);

    const anaMessages = fixtures.filter((_, index) => index % 2 === 0);
    const betoMessages = fixtures.filter((_, index) => index % 2 === 1);
    const chunk = items => Array.from({ length: Math.ceil(items.length / 20) }, (_, index) => items.slice(index * 20, (index + 1) * 20));
    const batches = [
      ...chunk(anaMessages).map(messages => ({ token: ana.token, messages })),
      ...chunk(betoMessages).map(messages => ({ token: beto.token, messages })),
    ];
    const send = batch => call(`/v1/conversations/${conversationId}/messages/batch`, {
      method: "POST", token: batch.token, body: { messages: batch.messages },
    });

    console.log(`Stress 1/5: cuentas y conversación listas; ${totalMessages} textos de español coloquial, errores tipográficos, inglés y emoji.`);
    const firstSends = await runBatches(batches, send);
    const canonical = new Map();
    const serverSeqs = new Set();
    let successfulBatches = 0;
    for (let batchIndex = 0; batchIndex < firstSends.length; batchIndex++) {
      const result = firstSends[batchIndex];
      expect(result.response.status === 200, `Lote inicial ${batchIndex + 1} falló: ${result.response.status}.`);
      const expectedBatch = batches[batchIndex].messages;
      expect(result.data.messages.length === expectedBatch.length, `Lote ${batchIndex + 1}: cantidad incorrecta.`);
      for (let index = 0; index < result.data.messages.length; index++) {
        const message = result.data.messages[index];
        const input = expectedBatch[index];
        expect(message.clientMessageId === input.clientMessageId && message.text === input.text, "El API alteró el mensaje enviado.");
        expect(message.conversationId === conversationId, "El API asignó el chat incorrecto.");
        expect(!serverSeqs.has(message.serverSeq), "Dos mensajes recibieron la misma secuencia.");
        serverSeqs.add(message.serverSeq);
        canonical.set(message.clientMessageId, { ...message, senderId: senders.get(message.senderId).id });
      }
      successfulBatches++;
    }
    expect(canonical.size === totalMessages && serverSeqs.size === totalMessages, "El envío concurrente perdió mensajes o secuencias.");

    console.log(`Stress 2/5: ${successfulBatches} lotes concurrentes guardaron ${canonical.size} mensajes con secuencias únicas.`);
    const retries = await runBatches(batches, send);
    for (let batchIndex = 0; batchIndex < retries.length; batchIndex++) {
      const result = retries[batchIndex];
      expect(result.response.status === 200, `Reintento ${batchIndex + 1} falló: ${result.response.status}.`);
      for (let index = 0; index < result.data.messages.length; index++) {
        const message = result.data.messages[index];
        const input = batches[batchIndex].messages[index];
        expect(message.id === canonical.get(input.clientMessageId).id, "El reintento creó una fila de mensaje duplicada.");
      }
    }
    const expectedById = new Map([...canonical].map(([id, message]) => [id, {
      ...message,
      senderId: senders.get(message.senderId).id,
      conversationId,
    }]));

    console.log(`Stress 3/5: ${retries.length} reintentos paralelos conservaron los mismos IDs de servidor.`);
    const [anaInbox, betoInbox] = await Promise.all([
      syncAll(ana.token), syncAll(beto.token),
    ]);
    const anaSeqs = new Set();
    const betoSeqs = new Set();
    assertHistory(anaInbox, ana.user, beto.user, expectedById, anaSeqs, null);
    assertHistory(betoInbox, beto.user, ana.user, expectedById, betoSeqs, null);
    expect(anaInbox.pages > 5 && betoInbox.pages > 5, "La sincronización no probó paginación de varias páginas.");

    let anaDelivered;
    let betoDelivered;
    if (compactSync) {
      const [anaDelta, betoDelta] = await Promise.all([
        syncAll(ana.token, anaInbox.cursor), syncAll(beto.token, betoInbox.cursor),
      ]);
      anaDelivered = { cursor: anaDelta.cursor, events: [...anaInbox.events, ...anaDelta.events] };
      betoDelivered = { cursor: betoDelta.cursor, events: [...betoInbox.events, ...betoDelta.events] };
      assertStatusEvents(anaDelivered.events, anaMessages, conversationId, "received", accounts[0].username);
      assertStatusEvents(betoDelivered.events, betoMessages, conversationId, "received", accounts[1].username);
    } else {
      [anaDelivered, betoDelivered] = await Promise.all([
        syncAll(ana.token), syncAll(beto.token),
      ]);
      assertHistory(anaDelivered, ana.user, beto.user, expectedById, new Set(), "received");
      assertHistory(betoDelivered, beto.user, ana.user, expectedById, new Set(), "received");
      assertStatusEvents(anaDelivered.events, anaMessages, conversationId, "received", accounts[0].username);
      assertStatusEvents(betoDelivered.events, betoMessages, conversationId, "received", accounts[1].username);
    }

    console.log(`Stress 4/5: ambas cuentas recuperaron ${totalMessages} mensajes; ${anaInbox.pages}+${betoInbox.pages} páginas y sin pérdidas ni duplicados.`);
    const readThroughSeq = Math.max(...[...canonical.values()].map(message => message.serverSeq));
    expect(Number.isSafeInteger(readThroughSeq), "No se pudo calcular la última secuencia del chat.");
    const [anaRead, betoRead] = await Promise.all([
      call(`/v1/conversations/${conversationId}/read`, {
        method: "POST", token: ana.token, body: { throughSeq: readThroughSeq },
      }),
      call(`/v1/conversations/${conversationId}/read`, {
        method: "POST", token: beto.token, body: { throughSeq: readThroughSeq },
      }),
    ]);
    expect(anaRead.response.status === 200 && anaRead.data.updated === totalMessages / 2, "Ana no marcó como leído cada mensaje recibido.");
    expect(betoRead.response.status === 200 && betoRead.data.updated === totalMessages / 2, "Beto no marcó como leído cada mensaje recibido.");
    const [anaFinal, betoFinal] = await Promise.all([
      syncAll(ana.token, anaDelivered.cursor), syncAll(beto.token, betoDelivered.cursor),
    ]);
    assertStatusEvents(anaFinal.events, anaMessages, conversationId, "read", accounts[0].username);
    assertStatusEvents(betoFinal.events, betoMessages, conversationId, "read", accounts[1].username);

    if (!compactSync) {
      const [anaHistoryAfterRead, betoHistoryAfterRead] = await Promise.all([
        syncAll(ana.token, 0), syncAll(beto.token, 0),
      ]);
      const finalAnaSeqs = new Set();
      const finalBetoSeqs = new Set();
      assertHistory(anaHistoryAfterRead, ana.user, beto.user, expectedById, finalAnaSeqs, "read");
      assertHistory(betoHistoryAfterRead, beto.user, ana.user, expectedById, finalBetoSeqs, "read");
      expect(finalAnaSeqs.size === totalMessages && finalBetoSeqs.size === totalMessages, "Faltaron secuencias después de marcar como leído.");
    }

    const finalHealth = await call("/v1/health");
    expect(finalHealth.response.status === 200, "El Worker no se recuperó del estrés.");
    completed = true;
    console.log(`Stress 5/5: ${totalMessages.toLocaleString("es-CO")} mensajes, ${successfulBatches} lotes concurrentes, ${retries.length} reintentos, paginación, recibido/leído y recuperación OK en ${((Date.now() - startedAt) / 1000).toFixed(1)} s.`);
  } finally {
    for (const session of sessions) {
      const result = await call("/v1/account", {
        method: "DELETE", token: session.token, body: { password },
      }).catch(() => null);
      if (result && result.response.status !== 204) {
        console.error(`No se pudo limpiar la cuenta temporal ${session.username}: ${result.response.status}.`);
      }
    }
    await chromeBrowser?.close().catch(() => {});
    if (!completed) console.error("El estrés falló; se intentó borrar cada cuenta temporal.");
  }
}

run().catch(error => {
  console.error(error?.stack || error);
  process.exitCode = 1;
});
