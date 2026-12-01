import { randomBytes, randomUUID } from "node:crypto";

const baseUrl = (process.env.GUARDIAN_API_URL || "http://127.0.0.1:8787").replace(/\/+$/, "");
const origin = process.env.GUARDIAN_WEB_ORIGIN || "https://guardian-534.pages.dev";
const password = `Prueba-${randomUUID()}-Clave!`;
const suffix = randomUUID().replaceAll("-", "").slice(0, 10);
const accounts = [
  { username: `qa_${suffix}a`, displayName: "Ana de prueba" },
  { username: `qa_${suffix}b`, displayName: "Beto de prueba" },
];
const wildcardAccount = { username: `qax_${suffix}`, displayName: "No debe aparecer" };
const sessions = [];

async function call(path, { method = "GET", token, body, requestOrigin = origin } = {}) {
  const headers = {};
  if (requestOrigin) headers.origin = requestOrigin;
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(baseUrl + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let data = {};
  if (text) {
    try { data = JSON.parse(text); }
    catch { throw new Error(`${method} ${path}: la respuesta no fue JSON (${response.status}).`); }
  }
  return { response, data };
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function register(account) {
  const { response, data } = await call("/v1/auth/register", {
    method: "POST", body: { ...account, password },
  });
  expect(response.status === 201, `No se creó ${account.username}: ${response.status} ${data.message || ""}`);
  sessions.push({ ...account, token: data.token });
  return data;
}

async function run() {
  let completed = false;
  try {
    const health = await call("/v1/health");
    expect(health.response.status === 200 && health.data.status === "ok", "Health check no respondió correctamente.");

    const roomSecret = randomBytes(32).toString("base64url");
    const roomCreate = await call("/v1/rooms", { method: "POST", body: { inviteSecret: roomSecret } });
    expect(roomCreate.response.status === 201 && roomCreate.data.room?.id, "No se pudo crear una sala sin cuenta.");
    const roomId = roomCreate.data.room.id;
    const guestMessage = {
      clientMessageId: randomUUID(), deviceId: randomUUID(), displayName: "Ana sin cuenta", text: "Hola desde mi iPhone 🙂",
    };
    const guestSend = await call(`/v1/rooms/${roomId}/messages/batch`, {
      method: "POST", token: roomSecret, body: { messages: [guestMessage] },
    });
    expect(guestSend.response.status === 200 && guestSend.data.messages[0]?.text === guestMessage.text,
      "No se pudo enviar un mensaje con la sala compartida.");
    const guestRetry = await call(`/v1/rooms/${roomId}/messages/batch`, {
      method: "POST", token: roomSecret, body: { messages: [guestMessage] },
    });
    expect(guestRetry.response.status === 200 && guestRetry.data.messages[0]?.id === guestSend.data.messages[0].id,
      "Reintentar un mensaje de sala lo duplicó.");
    const guestCollision = await call(`/v1/rooms/${roomId}/messages/batch`, {
      method: "POST", token: roomSecret, body: { messages: [{ ...guestMessage, text: "Texto distinto" }] },
    });
    expect(guestCollision.response.status === 409, "La sala aceptó reutilizar un ID con otro contenido.");
    const secondDeviceMessage = {
      clientMessageId: randomUUID(), deviceId: randomUUID(), displayName: "Beto en otro dispositivo", text: "Ya te leo.",
    };
    const secondDeviceSend = await call(`/v1/rooms/${roomId}/messages/batch`, {
      method: "POST", token: roomSecret, body: { messages: [secondDeviceMessage] },
    });
    expect(secondDeviceSend.response.status === 200, "Un segundo dispositivo no pudo escribir en la sala compartida.");
    const guestRead = await call(`/v1/rooms/${roomId}/messages?after=0`, { token: roomSecret });
    expect(guestRead.response.status === 200 && guestRead.data.messages.length === 2 &&
      guestRead.data.messages[0].senderName === "Ana sin cuenta", "Otro dispositivo no pudo leer el mensaje de la sala.");
    const guestCursor = await call(`/v1/rooms/${roomId}/messages?after=${guestRead.data.messages[0].seq}`, { token: roomSecret });
    expect(guestCursor.response.status === 200 && guestCursor.data.messages.length === 1 &&
      guestCursor.data.messages[0].text === secondDeviceMessage.text, "La sala no respetó la sincronización incremental por cursor.");
    const guestUnauthorized = await call(`/v1/rooms/${roomId}/messages?after=0`);
    expect(guestUnauthorized.response.status === 401, "Una persona sin el enlace pudo leer la sala.");
    const guestBadOrigin = await call("/v1/rooms", {
      method: "POST", body: { inviteSecret: randomBytes(32).toString("base64url") }, requestOrigin: "https://sitio-ajeno.invalid",
    });
    expect(guestBadOrigin.response.status === 403, "El Worker permitió crear una sala desde un origen no autorizado.");

    const deniedOrigin = await call("/v1/health", { requestOrigin: "https://sitio-ajeno.invalid" });
    expect(deniedOrigin.response.status === 403, "El Worker permitió un origen web no autorizado.");

    const weakPassword = await call("/v1/auth/register", {
      method: "POST", body: { ...accounts[0], password: "corta" },
    });
    expect(weakPassword.response.status === 400, "El registro aceptó una contraseña demasiado corta.");

    const ana = await register(accounts[0]);
    const duplicate = await call("/v1/auth/register", {
      method: "POST", body: { ...accounts[0], password },
    });
    expect(duplicate.response.status === 409, "El Worker permitió repetir el identificador.");

    const beto = await register(accounts[1]);
    await register(wildcardAccount);
    const login = await call("/v1/auth/login", {
      method: "POST", body: { username: accounts[0].username.toUpperCase(), password },
    });
    expect(login.response.status === 200 && login.data.user.id === ana.user.id, "El inicio de sesión no normalizó mayúsculas.");

    const search = await call(`/v1/users?query=${accounts[1].username.slice(0, 6)}`, { token: ana.token });
    expect(search.response.status === 200 && search.data.users.some(user => user.id === beto.user.id), "La búsqueda no encontró a la otra cuenta.");
    const underscoreSearch = await call("/v1/users?query=qa_", { token: ana.token });
    expect(underscoreSearch.response.status === 200 &&
      underscoreSearch.data.users.some(user => user.id === beto.user.id) &&
      underscoreSearch.data.users.every(user => user.username.startsWith("qa_")),
    "El guion bajo se interpretó como comodín en la búsqueda.");

    const created = await call("/v1/conversations", {
      method: "POST", token: ana.token, body: { username: accounts[1].username },
    });
    const reopened = await call("/v1/conversations", {
      method: "POST", token: beto.token, body: { username: accounts[0].username },
    });
    expect(created.response.status === 200 && created.data.conversation.id === reopened.data.conversation.id,
      "Abrir el mismo chat desde ambas cuentas creó conversaciones distintas.");
    const conversationId = created.data.conversation.id;

    const clientMessageId = randomUUID();
    const sent = await call(`/v1/conversations/${conversationId}/messages/batch`, {
      method: "POST", token: ana.token, body: { messages: [{ clientMessageId, text: "Hola, ¿sí te llegó? 🙂" }] },
    });
    const retried = await call(`/v1/conversations/${conversationId}/messages/batch`, {
      method: "POST", token: ana.token, body: { messages: [{ clientMessageId, text: "Hola, ¿sí te llegó? 🙂" }] },
    });
    expect(sent.response.status === 200 && retried.response.status === 200 &&
      sent.data.messages[0].id === retried.data.messages[0].id, "Reintentar el envío duplicó el mensaje.");

    const collision = await call(`/v1/conversations/${conversationId}/messages/batch`, {
      method: "POST", token: ana.token, body: { messages: [{ clientMessageId, text: "contenido distinto" }] },
    });
    expect(collision.response.status === 409, "Se aceptó reutilizar un ID con contenido distinto.");

    const senderBeforeDelivery = await call("/v1/sync?after=0", { token: ana.token });
    const sentCopy = senderBeforeDelivery.data.events.find(event => event.type === "message.created" &&
      event.payload.message.clientMessageId === clientMessageId);
    expect(senderBeforeDelivery.response.status === 200 && sentCopy?.payload.message.status === "sent" &&
      !senderBeforeDelivery.data.events.some(event => event.type === "message.status"),
    "Sincronizar el dispositivo emisor marcó el mensaje como recibido antes de entregarlo.");

    const received = await call("/v1/sync?after=0", { token: beto.token });
    expect(received.response.status === 200 && received.data.events.length === 1 &&
      received.data.events[0].payload.message.text === "Hola, ¿sí te llegó? 🙂" &&
      received.data.events[0].payload.message.status === "received", "El destinatario no recibió el texto y el estado.");

    const receipt = await call(`/v1/sync?after=${senderBeforeDelivery.data.cursor}`, { token: ana.token });
    const senderHistory = await call("/v1/sync?after=0", { token: ana.token });
    const senderCopy = senderHistory.data.events.find(event => event.type === "message.created" &&
      event.payload.message.clientMessageId === clientMessageId);
    expect(senderHistory.response.status === 200 && senderCopy?.payload.message.text === "Hola, ¿sí te llegó? 🙂" &&
      senderCopy.payload.message.status === "received" && senderCopy.payload.conversationTitle === accounts[1].displayName &&
      senderHistory.data.events.filter(event => event.type === "message.created" &&
        event.payload.message.clientMessageId === clientMessageId).length === 1 &&
      receipt.data.events.some(event => event.type === "message.status" && event.payload.status === "received"),
    "El remitente no recuperó su copia ni la confirmación de recibido.");
    const staleCursorHistory = await call("/v1/sync?after=9007199254740991", { token: ana.token });
    expect(staleCursorHistory.response.status === 200 &&
      staleCursorHistory.data.events.some(event => event.type === "message.created" &&
        event.payload.message.clientMessageId === clientMessageId) &&
      staleCursorHistory.data.cursor === senderHistory.data.cursor,
    "Un cursor antiguo por encima del historial disponible no recuperó los mensajes.");
    const secondDeviceLogin = await call("/v1/auth/login", {
      method: "POST", body: { username: accounts[0].username, password },
    });
    expect(secondDeviceLogin.response.status === 200, "No se pudo iniciar una segunda sesión del remitente.");
    const secondDeviceSync = await call("/v1/sync?after=0", { token: secondDeviceLogin.data.token });
    expect(secondDeviceSync.response.status === 200 && secondDeviceSync.data.events.some(event =>
      event.type === "message.created" && event.payload.message.clientMessageId === clientMessageId &&
      event.payload.conversationTitle === accounts[1].displayName),
    "Una segunda sesión del remitente no pudo recuperar el historial enviado.");
    const read = await call(`/v1/conversations/${conversationId}/read`, {
      method: "POST", token: beto.token, body: { throughSeq: sent.data.messages[0].serverSeq },
    });
    expect(read.response.status === 200 && read.data.updated === 1, "No se marcó el mensaje como leído.");
    const readReceipt = await call(`/v1/sync?after=${senderHistory.data.cursor}`, { token: ana.token });
    expect(readReceipt.response.status === 200 && readReceipt.data.events.some(event => event.payload.status === "read"),
      "No llegó la confirmación de leído al remitente.");

    const simultaneousAnaId = randomUUID();
    const simultaneousBetoId = randomUUID();
    const simultaneousAnaText = `Ana simultánea ${suffix}`;
    const simultaneousBetoText = `Beto simultáneo ${suffix}`;
    const [anaFirstSend, anaDuplicateSend, betoCrossSend] = await Promise.all([
      call(`/v1/conversations/${conversationId}/messages/batch`, {
        method: "POST", token: ana.token, body: { messages: [{ clientMessageId: simultaneousAnaId, text: simultaneousAnaText }] },
      }),
      call(`/v1/conversations/${conversationId}/messages/batch`, {
        method: "POST", token: ana.token, body: { messages: [{ clientMessageId: simultaneousAnaId, text: simultaneousAnaText }] },
      }),
      call(`/v1/conversations/${conversationId}/messages/batch`, {
        method: "POST", token: beto.token, body: { messages: [{ clientMessageId: simultaneousBetoId, text: simultaneousBetoText }] },
      }),
    ]);
    expect(anaFirstSend.response.status === 200 && anaDuplicateSend.response.status === 200 &&
      anaFirstSend.data.messages[0].id === anaDuplicateSend.data.messages[0].id &&
      betoCrossSend.response.status === 200 &&
      anaFirstSend.data.messages[0].serverSeq !== betoCrossSend.data.messages[0].serverSeq,
    "Los envíos simultáneos duplicaron el mismo mensaje o asignaron secuencias repetidas.");
    const [anaSimultaneousInbox, betoSimultaneousInbox] = await Promise.all([
      call("/v1/sync?after=0", { token: ana.token }),
      call("/v1/sync?after=0", { token: beto.token }),
    ]);
    const messageCopies = (inbox, id) => inbox.data.events.filter(event => event.type === "message.created" &&
      event.payload.message.clientMessageId === id);
    expect(anaSimultaneousInbox.response.status === 200 && betoSimultaneousInbox.response.status === 200 &&
      messageCopies(anaSimultaneousInbox, simultaneousAnaId).length === 1 &&
      messageCopies(anaSimultaneousInbox, simultaneousBetoId).length === 1 &&
      messageCopies(betoSimultaneousInbox, simultaneousAnaId).length === 1 &&
      messageCopies(betoSimultaneousInbox, simultaneousBetoId).length === 1,
    "La sincronización cruzada perdió o duplicó un mensaje simultáneo.");

    const badDelete = await call("/v1/account", {
      method: "DELETE", token: ana.token, body: { password: "contraseña incorrecta" },
    });
    expect(badDelete.response.status === 401, "Se permitió borrar una cuenta con contraseña incorrecta.");

    const deleted = await call("/v1/account", { method: "DELETE", token: ana.token, body: { password } });
    expect(deleted.response.status === 204, "No se pudo borrar la primera cuenta.");
    sessions.shift();
    const conversations = await call("/v1/conversations", { token: beto.token });
    expect(conversations.response.status === 200 && conversations.data.conversations.length === 0,
      "Al borrar una cuenta quedó una conversación huérfana.");
    completed = true;
    console.log("Worker OK: sala sin cuentas con enlace secreto, dos dispositivos, cola/cursor/idempotencia, CORS; chat clásico con cuentas, entrega, recibidos/leídos y borrado.");
  } finally {
    for (const session of sessions) {
      await call("/v1/account", { method: "DELETE", token: session.token, body: { password } }).catch(() => {});
    }
    if (!completed) console.error("La prueba terminó con error; las cuentas temporales se intentaron borrar.");
  }
}

run().catch(error => {
  console.error(error.message || "Falló la prueba del Worker.");
  process.exitCode = 1;
});
