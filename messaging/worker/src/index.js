import { MODELS } from "../../../src/catalog.js";

const encoder = new TextEncoder();
const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PASSWORD_ITERATIONS = 100_000;
const MAX_BODY_BYTES = 64 * 1024;
const DEFAULT_ORIGINS = [
  "https://guardian-534.pages.dev",
  "https://rough-resonance-17b6.yilberel.workers.dev",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function response(body, status = 200, headers = {}) {
  const outputHeaders = new Headers(headers);
  outputHeaders.set("Content-Type", "application/json; charset=utf-8");
  outputHeaders.set("Cache-Control", "no-store");
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: outputHeaders });
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function bytesToHex(bytes) {
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value) {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return null;
  return Uint8Array.from(value.match(/.{2}/g), pair => parseInt(pair, 16));
}

function normalizeUsername(value) {
  return String(value || "").normalize("NFKC").trim().toLowerCase();
}

function validateDisplayName(value) {
  if (typeof value !== "string") return "";
  return value.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 48);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseJsonObject(value) {
  if (!isPlainObject(value)) throw new HttpError(400, "El formato de la solicitud no es válido.");
  return value;
}

async function readJson(request) {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) throw new HttpError(413, "La solicitud es demasiado grande.");
  const raw = await request.text();
  if (encoder.encode(raw).byteLength > MAX_BODY_BYTES) throw new HttpError(413, "La solicitud es demasiado grande.");
  let body;
  try { body = JSON.parse(raw); }
  catch { throw new HttpError(400, "El contenido JSON no es válido."); }
  return parseJsonObject(body);
}

async function passwordHash(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_ITERATIONS }, key, 256);
  return `pbkdf2$sha256$${PASSWORD_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password, encoded) {
  const parts = String(encoded || "").split("$");
  if (parts.length !== 5 || parts[0] !== "pbkdf2" || parts[1] !== "sha256" || Number(parts[2]) !== PASSWORD_ITERATIONS) return false;
  const salt = hexToBytes(parts[3]);
  const expected = hexToBytes(parts[4]);
  if (!salt || salt.length !== 16 || !expected || expected.length !== 32) return false;
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const actual = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_ITERATIONS }, key, 256));
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) mismatch |= actual[index] ^ expected[index];
  return mismatch === 0;
}

async function signingKey(secret) {
  if (typeof secret !== "string" || secret.length < 32) throw new Error("Missing JWT secret");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

async function createToken(user, secret) {
  const key = await signingKey(secret);
  const now = Math.floor(Date.now() / 1000);
  const header = bytesToBase64Url(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const payload = bytesToBase64Url(encoder.encode(JSON.stringify({
    iss: "guardian-messaging", sub: user.id, username: user.username, iat: now, exp: now + 12 * 60 * 60,
  })));
  const content = `${header}.${payload}`;
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(content)));
  return `${content}.${bytesToBase64Url(signature)}`;
}

async function readToken(token, secret) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(base64UrlToBytes(parts[1])));
    if (header.alg !== "HS256" || header.typ !== "JWT" || claims.iss !== "guardian-messaging" ||
        typeof claims.sub !== "string" || !UUID_RE.test(claims.sub) || !Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000) return null;
    const key = await signingKey(secret);
    const valid = await crypto.subtle.verify("HMAC", key, base64UrlToBytes(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
    return valid ? claims : null;
  } catch { return null; }
}

async function authenticate(request, env) {
  const match = /^Bearer\s+([^\s]+)$/i.exec(request.headers.get("authorization") || "");
  const claims = match ? await readToken(match[1], env.JWT_SECRET) : null;
  if (!claims) throw new HttpError(401, "Inicia sesión para continuar.");
  const user = await env.DB.prepare("SELECT id, username, display_name, password_hash FROM users WHERE id = ? LIMIT 1")
    .bind(claims.sub).first();
  if (!user) throw new HttpError(401, "Inicia sesión para continuar.");
  return user;
}

function publicUser(user) {
  return { id: user.id, username: user.username, displayName: user.display_name };
}

function mapMessage(row) {
  return {
    id: row.id,
    clientMessageId: row.client_message_id,
    serverSeq: Number(row.seq),
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    text: row.body,
    createdAt: row.created_at,
    status: row.read_at ? "read" : row.received_at ? "received" : "sent",
  };
}

async function resolveModelResume(url) {
  const model = MODELS.find(item => item.id === "qwen3-4b");
  const offset = Number(url.searchParams.get("offset"));
  if (!Number.isSafeInteger(offset) || offset < 0 || offset >= model.bytes) {
    throw new HttpError(400, "El punto de reanudación no es válido.");
  }
  let upstream;
  try {
    upstream = await fetch(model.url, {
      method: "GET",
      headers: { Range: `bytes=${offset}-` },
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    throw new HttpError(502, "No se pudo obtener una nueva dirección para continuar la descarga.");
  }
  if (![301, 302, 303, 307, 308].includes(upstream.status)) {
    throw new HttpError(502, `El servidor de modelos no preparó la reanudación (HTTP ${upstream.status}).`);
  }
  const location = upstream.headers.get("location");
  let target;
  try { target = new URL(location); }
  catch { throw new HttpError(502, "El servidor de modelos devolvió una dirección de reanudación no válida."); }
  const host = target.hostname.toLowerCase();
  const trustedHost = host === "hf.co" || host.endsWith(".hf.co") || host === "huggingface.co" || host.endsWith(".huggingface.co");
  if (target.protocol !== "https:" || !trustedHost) {
    throw new HttpError(502, "El servidor de modelos devolvió un destino no autorizado.");
  }
  return response({ url: target.href, offset });
}

async function batchD1(env, statements, chunkSize = 50) {
  const results = [];
  for (let offset = 0; offset < statements.length; offset += chunkSize) {
    results.push(...await env.DB.batch(statements.slice(offset, offset + chunkSize)));
  }
  return results;
}

async function enforceRateLimit(request, env, scope, identity, max, windowMs) {
  const now = Date.now();
  const key = await signingKey(env.JWT_SECRET);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${scope}:${identity}`)));
  const bucket = bytesToBase64Url(digest.slice(0, 18));
  const result = await env.DB.prepare(
    "INSERT INTO rate_limits(bucket_key, window_started, hit_count) VALUES(?, ?, 1) " +
    "ON CONFLICT(bucket_key) DO UPDATE SET " +
    "hit_count = CASE WHEN rate_limits.window_started + ? <= ? THEN 1 ELSE rate_limits.hit_count + 1 END, " +
    "window_started = CASE WHEN rate_limits.window_started + ? <= ? THEN ? ELSE rate_limits.window_started END " +
    "RETURNING hit_count",
  ).bind(bucket, now, windowMs, now, windowMs, now, now).first();
  if (Number(result?.hit_count || 0) > max) throw new HttpError(429, "Demasiados intentos. Espera un momento y vuelve a intentar.");
  if (Math.random() < 0.01) env.DB.prepare("DELETE FROM rate_limits WHERE window_started < ?").bind(now - 24 * 60 * 60 * 1000).run().catch(() => {});
}

async function register(request, env) {
  const body = await readJson(request);
  if (Object.keys(body).sort().join(",") !== "displayName,password,username" ||
      typeof body.username !== "string" || body.username.length < 3 || body.username.length > 24 ||
      typeof body.displayName !== "string" || body.displayName.length < 1 || body.displayName.length > 48 ||
      typeof body.password !== "string" || body.password.length < 12 || body.password.length > 128) {
    throw new HttpError(400, "Revisa el identificador, el nombre y la contraseña (mínimo 12 caracteres).");
  }
  const username = normalizeUsername(body.username);
  const displayName = validateDisplayName(body.displayName);
  if (!USERNAME_RE.test(username)) throw new HttpError(400, "El identificador solo admite letras, números y guion bajo.");
  if (!displayName) throw new HttpError(400, "Escribe el nombre que verán tus contactos.");
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  await enforceRateLimit(request, env, "register-ip", ip, 5, 60 * 60 * 1000);
  const user = { id: crypto.randomUUID(), username, displayName };
  const hash = await passwordHash(body.password);
  const createdAt = new Date().toISOString();
  const result = await env.DB.prepare(
    "INSERT INTO users(id, username, display_name, password_hash, created_at) VALUES(?, ?, ?, ?, ?) " +
    "ON CONFLICT(username) DO NOTHING",
  ).bind(user.id, username, displayName, hash, createdAt).run();
  if (!result.meta?.changes) throw new HttpError(409, "Ese identificador ya está ocupado.");
  return response({ token: await createToken(user, env.JWT_SECRET), user }, 201);
}

let dummyHashPromise;
async function login(request, env) {
  const body = await readJson(request);
  if (Object.keys(body).sort().join(",") !== "password,username" ||
      typeof body.username !== "string" || body.username.length < 3 || body.username.length > 24 ||
      typeof body.password !== "string" || body.password.length < 1 || body.password.length > 128) {
    throw new HttpError(400, "El identificador o la contraseña no tienen un formato válido.");
  }
  const username = normalizeUsername(body.username);
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  await enforceRateLimit(request, env, "login-ip", ip, 30, 15 * 60 * 1000);
  await enforceRateLimit(request, env, "login-user", username, 8, 15 * 60 * 1000);
  const user = await env.DB.prepare("SELECT id, username, display_name, password_hash FROM users WHERE username = ? LIMIT 1")
    .bind(username).first();
  if (!user) {
    dummyHashPromise ||= passwordHash("guardian-invalid-account-dummy-password");
    await verifyPassword(body.password, await dummyHashPromise);
    throw new HttpError(401, "Identificador o contraseña no válidos.");
  }
  if (!await verifyPassword(body.password, user.password_hash)) throw new HttpError(401, "Identificador o contraseña no válidos.");
  const publicAccount = publicUser(user);
  return response({ token: await createToken(publicAccount, env.JWT_SECRET), user: publicAccount });
}

async function deleteAccount(request, env, user) {
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "password" || typeof body.password !== "string" || !body.password.length || body.password.length > 128) {
    throw new HttpError(400, "Escribe tu contraseña para confirmar la eliminación.");
  }
  if (!await verifyPassword(body.password, user.password_hash)) {
    throw new HttpError(401, "La contraseña no coincide. La cuenta no se eliminó.");
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM conversations WHERE id IN (SELECT conversation_id FROM conversation_members WHERE user_id = ?)").bind(user.id),
    env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
  ]);
  return response(null, 204);
}

async function searchUsers(url, env, user) {
  const query = url.searchParams.get("query") || "";
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(query)) throw new HttpError(400, "Escribe al menos 3 letras, números o guiones bajos.");
  const result = await env.DB.prepare(
    "SELECT id, username, display_name FROM users WHERE substr(username, 1, length(?)) = ? AND id <> ? ORDER BY username LIMIT 12",
  ).bind(normalizeUsername(query), normalizeUsername(query), user.id).all();
  return response({ users: (result.results || []).map(publicUser) });
}

async function conversationForUser(env, userId, conversationId) {
  return env.DB.prepare(
    "SELECT c.id, partner.id AS partner_id, partner.username AS partner_username, " +
    "partner.display_name AS partner_name, COALESCE(MAX(m.created_at), c.created_at) AS updated_at " +
    "FROM conversations c " +
    "JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ? " +
    "JOIN conversation_members other ON other.conversation_id = c.id AND other.user_id <> ? " +
    "JOIN users partner ON partner.id = other.user_id " +
    "LEFT JOIN messages m ON m.conversation_id = c.id " +
    "WHERE c.id = ? GROUP BY c.id, partner.id",
  ).bind(userId, userId, conversationId).first();
}

function mapConversation(row) {
  return {
    id: row.id,
    partnerId: row.partner_id,
    partnerUsername: row.partner_username,
    partnerName: row.partner_name,
    updatedAt: row.updated_at,
  };
}

async function listConversations(env, user) {
  const result = await env.DB.prepare(
    "SELECT c.id, partner.id AS partner_id, partner.username AS partner_username, " +
    "partner.display_name AS partner_name, COALESCE(MAX(m.created_at), c.created_at) AS updated_at " +
    "FROM conversations c " +
    "JOIN conversation_members mine ON mine.conversation_id = c.id AND mine.user_id = ? " +
    "JOIN conversation_members other ON other.conversation_id = c.id AND other.user_id <> ? " +
    "JOIN users partner ON partner.id = other.user_id " +
    "LEFT JOIN messages m ON m.conversation_id = c.id " +
    "GROUP BY c.id, partner.id ORDER BY updated_at DESC LIMIT 100",
  ).bind(user.id, user.id).all();
  return response({ conversations: (result.results || []).map(mapConversation) });
}

async function createConversation(request, env, user) {
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "username" || typeof body.username !== "string" || !/^[a-zA-Z0-9_]{3,24}$/.test(body.username)) {
    throw new HttpError(400, "Escribe un identificador válido.");
  }
  const other = await env.DB.prepare("SELECT id FROM users WHERE username = ? LIMIT 1").bind(normalizeUsername(body.username)).first();
  if (!other || other.id === user.id) throw new HttpError(404, "No encontramos ese usuario.");
  const pairKey = [user.id, other.id].sort().join(":");
  const existing = await env.DB.prepare("SELECT id FROM conversations WHERE pair_key = ? LIMIT 1").bind(pairKey).first();
  const conversationId = existing?.id || crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO conversations(id, pair_key, created_at) VALUES(?, ?, ?) ON CONFLICT(pair_key) DO NOTHING")
      .bind(conversationId, pairKey, now),
  ]);
  const conversation = await env.DB.prepare("SELECT id FROM conversations WHERE pair_key = ? LIMIT 1").bind(pairKey).first();
  if (!conversation) throw new Error("Conversation creation failed");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO conversation_members(conversation_id, user_id, joined_at) VALUES(?, ?, ?) ON CONFLICT DO NOTHING")
      .bind(conversation.id, user.id, now),
    env.DB.prepare("INSERT INTO conversation_members(conversation_id, user_id, joined_at) VALUES(?, ?, ?) ON CONFLICT DO NOTHING")
      .bind(conversation.id, other.id, now),
  ]);
  const row = await conversationForUser(env, user.id, conversation.id);
  if (!row) throw new Error("Conversation membership failed");
  return response({ conversation: mapConversation(row) });
}

async function sendMessages(request, env, user, conversationId) {
  if (!UUID_RE.test(conversationId)) throw new HttpError(400, "La conversación no es válida.");
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "messages" || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
    throw new HttpError(400, "Envía entre 1 y 20 mensajes por lote.");
  }
  const seen = new Set();
  const normalized = body.messages.map(item => {
    if (!isPlainObject(item) || Object.keys(item).sort().join(",") !== "clientMessageId,text" ||
        typeof item.clientMessageId !== "string" || !UUID_RE.test(item.clientMessageId) ||
        typeof item.text !== "string" || item.text.length > 2000) throw new HttpError(400, "Hay un mensaje con formato no válido.");
    const text = item.text.normalize("NFC").trim();
    if (!text) throw new HttpError(400, "El mensaje no puede estar vacío.");
    if (seen.has(item.clientMessageId)) throw new HttpError(400, "Hay identificadores de mensaje repetidos.");
    seen.add(item.clientMessageId);
    return { clientMessageId: item.clientMessageId, text };
  });
  const member = await env.DB.prepare("SELECT 1 AS ok FROM conversation_members WHERE conversation_id = ? AND user_id = ?")
    .bind(conversationId, user.id).first();
  if (!member) throw new HttpError(404, "No tienes acceso a esta conversación.");
  const sender = publicUser(user);
  const partner = await env.DB.prepare(
    "SELECT u.id, u.display_name FROM conversation_members cm JOIN users u ON u.id = cm.user_id " +
    "WHERE cm.conversation_id = ? AND cm.user_id <> ? LIMIT 1",
  ).bind(conversationId, user.id).first();
  if (!partner) throw new HttpError(404, "No encontramos al otro participante de esta conversación.");
  const output = [];
  const eventStatements = [];
  for (const item of normalized) {
    const proposedId = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO messages(id, conversation_id, sender_id, client_message_id, body, created_at) VALUES(?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(sender_id, client_message_id) DO NOTHING",
    ).bind(proposedId, conversationId, user.id, item.clientMessageId, item.text, now).run();
    const row = await env.DB.prepare(
      "SELECT id, seq, conversation_id, sender_id, client_message_id, body, created_at, received_at, read_at " +
      "FROM messages WHERE sender_id = ? AND client_message_id = ? LIMIT 1",
    ).bind(user.id, item.clientMessageId).first();
    if (!row || row.conversation_id !== conversationId || row.body !== item.text) {
      throw new HttpError(409, "El identificador del mensaje ya se usó con otro contenido.");
    }
    const message = mapMessage(row);
    const senderPayload = JSON.stringify({
      message: { ...message, status: "sent" },
      conversationTitle: partner.display_name,
    });
    const recipientPayload = JSON.stringify({
      message: { ...message, status: "sent" },
      conversationTitle: sender.displayName,
    });
    eventStatements.push(env.DB.prepare(
      "INSERT OR IGNORE INTO message_events(user_id, event_type, event_status, conversation_id, message_id, payload, created_at) " +
      "VALUES(?, 'message.created', '', ?, ?, ?, ?)",
    ).bind(user.id, conversationId, row.id, senderPayload, now));
    eventStatements.push(env.DB.prepare(
      "INSERT OR IGNORE INTO message_events(user_id, event_type, event_status, conversation_id, message_id, payload, created_at) " +
      "VALUES(?, 'message.created', '', ?, ?, ?, ?)",
    ).bind(partner.id, conversationId, row.id, recipientPayload, now));
    output.push(message);
  }
  if (eventStatements.length) await env.DB.batch(eventStatements);
  return response({ messages: output });
}

async function syncEvents(url, env, user) {
  const afterText = url.searchParams.get("after") || "0";
  if (!/^\d{1,16}$/.test(afterText)) throw new HttpError(400, "El cursor de sincronización no es válido.");
  const after = Number(afterText);
  if (!Number.isSafeInteger(after)) throw new HttpError(400, "El cursor de sincronización no es válido.");
  const latest = await env.DB.prepare(
    "SELECT COALESCE(MAX(id), 0) AS latest_id FROM message_events WHERE user_id = ?",
  ).bind(user.id).first();
  const effectiveAfter = after > Number(latest?.latest_id || 0) ? 0 : after;
  const result = await env.DB.prepare(
    "SELECT id, event_type, conversation_id, message_id, payload FROM message_events " +
    "WHERE user_id = ? AND id > ? ORDER BY id ASC LIMIT 100",
  ).bind(user.id, effectiveAfter).all();
  const parsedEvents = [];
  for (const event of result.results || []) {
    try {
      parsedEvents.push({
        row: event,
        payload: JSON.parse(event.payload),
      });
    } catch {}
  }

  const messageIds = [...new Set(parsedEvents
    .filter(item => item.row.event_type === "message.created")
    .map(item => item.row.message_id))];
  const messagesById = new Map();
  for (let offset = 0; offset < messageIds.length; offset += 50) {
    const ids = messageIds.slice(offset, offset + 50);
    const placeholders = ids.map(() => "?").join(",");
    const rows = await env.DB.prepare(
      "SELECT id, seq, conversation_id, sender_id, client_message_id, body, created_at, received_at, read_at " +
      `FROM messages WHERE id IN (${placeholders})`,
    ).bind(...ids).all();
    for (const row of rows.results || []) messagesById.set(row.id, row);
  }

  const receivedAt = new Date().toISOString();
  const pendingReceipts = [];
  const updateStatements = [];
  const incomingRows = [];
  for (const row of messagesById.values()) {
    if (row.sender_id === user.id) continue;
    incomingRows.push(row);
    if (row.received_at) continue;
    updateStatements.push(env.DB.prepare(
      "UPDATE messages SET received_at = ? WHERE id = ? AND sender_id <> ? AND received_at IS NULL",
    ).bind(receivedAt, row.id, user.id));
  }

  const updateResults = updateStatements.length ? await batchD1(env, updateStatements) : [];
  let updateIndex = 0;
  for (const row of incomingRows) {
    if (row.received_at) continue;
    row.received_at = receivedAt;
    if (Number(updateResults[updateIndex]?.meta?.changes || 0) > 0) {
      const receipt = JSON.stringify({ clientMessageId: row.client_message_id, conversationId: row.conversation_id,
        status: "received", serverSeq: Number(row.seq) });
      pendingReceipts.push(env.DB.prepare(
        "INSERT OR IGNORE INTO message_events(user_id, event_type, event_status, conversation_id, message_id, payload, created_at) " +
        "VALUES(?, 'message.status', 'received', ?, ?, ?, ?)",
      ).bind(row.sender_id, row.conversation_id, row.id, receipt, receivedAt));
    }
    updateIndex++;
  }
  if (pendingReceipts.length) await batchD1(env, pendingReceipts);

  const events = [];
  for (const item of parsedEvents) {
    const { row } = item;
    let payload = item.payload;
    if (row.event_type === "message.created") {
      const messageRow = messagesById.get(row.message_id);
      if (messageRow) {
        const message = mapMessage(messageRow);
        payload = {
          ...payload,
          message: { ...(payload.message || {}), ...message, status: message.status },
        };
      }
    }
    events.push({ id: Number(row.id), type: row.event_type, conversationId: row.conversation_id, payload });
  }
  const cursor = events.length ? events[events.length - 1].id : effectiveAfter;
  return response({ events, cursor, hasMore: events.length === 100 });
}

async function markRead(request, env, user, conversationId) {
  if (!UUID_RE.test(conversationId)) throw new HttpError(400, "La conversación no es válida.");
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "throughSeq" || !Number.isSafeInteger(body.throughSeq) || body.throughSeq < 0) {
    throw new HttpError(400, "La posición de lectura no es válida.");
  }
  const member = await env.DB.prepare("SELECT 1 AS ok FROM conversation_members WHERE conversation_id = ? AND user_id = ?")
    .bind(conversationId, user.id).first();
  if (!member) throw new HttpError(404, "No tienes acceso a esta conversación.");
  const readAt = new Date().toISOString();
  const result = await env.DB.prepare(
    "UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id <> ? AND seq <= ? " +
    "AND received_at IS NOT NULL AND read_at IS NULL RETURNING id, seq, sender_id, client_message_id",
  ).bind(readAt, conversationId, user.id, body.throughSeq).all();
  await env.DB.prepare(
    "INSERT OR IGNORE INTO message_events(user_id, event_type, event_status, conversation_id, message_id, payload, created_at) " +
    "SELECT m.sender_id, 'message.status', 'read', m.conversation_id, m.id, " +
    "json_object('clientMessageId', m.client_message_id, 'conversationId', m.conversation_id, " +
    "'status', 'read', 'serverSeq', m.seq), ? FROM messages AS m " +
    "WHERE m.conversation_id = ? AND m.sender_id <> ? AND m.seq <= ? " +
    "AND m.received_at IS NOT NULL AND m.read_at IS NOT NULL " +
    "AND NOT EXISTS (SELECT 1 FROM message_events AS e WHERE e.user_id = m.sender_id " +
    "AND e.event_type = 'message.status' AND e.event_status = 'read' AND e.message_id = m.id)",
  ).bind(readAt, conversationId, user.id, body.throughSeq).run();
  if (result.results?.length) {
    await env.DB.prepare("UPDATE conversation_members SET last_read_seq = MAX(last_read_seq, ?) WHERE conversation_id = ? AND user_id = ?")
      .bind(Math.max(...result.results.map(message => Number(message.seq))), conversationId, user.id).run();
  }
  return response({ updated: result.results?.length || 0 });
}

async function guestRoomSecretHash(secret) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(secret)));
  return bytesToHex(digest);
}

function validGuestRoomSecret(secret) {
  if (typeof secret !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return false;
  try {
    const bytes = base64UrlToBytes(secret);
    return bytes.length === 32 && bytesToBase64Url(bytes) === secret;
  } catch { return false; }
}

async function createGuestRoom(request, env) {
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "inviteSecret" || !validGuestRoomSecret(body.inviteSecret)) {
    throw new HttpError(400, "No se pudo crear el enlace seguro de la sala.");
  }
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  await enforceRateLimit(request, env, "guest-room-create", ip, 5, 60 * 60 * 1000);
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await env.DB.prepare("INSERT INTO guest_rooms(id, secret_hash, created_at) VALUES(?, ?, ?)")
    .bind(id, await guestRoomSecretHash(body.inviteSecret), createdAt).run();
  return response({ room: { id } }, 201);
}

async function authorizeGuestRoom(request, env, roomId) {
  if (!UUID_RE.test(roomId)) throw new HttpError(404, "No encontramos esa sala.");
  const match = /^Bearer\s+([^\s]+)$/i.exec(request.headers.get("authorization") || "");
  const secret = match?.[1];
  if (!validGuestRoomSecret(secret)) throw new HttpError(401, "El enlace de la sala no es válido.");
  const secretHash = await guestRoomSecretHash(secret);
  const room = await env.DB.prepare("SELECT id FROM guest_rooms WHERE id = ? AND secret_hash = ? LIMIT 1")
    .bind(roomId, secretHash).first();
  if (!room) throw new HttpError(401, "El enlace no da acceso a esa sala.");
  return { id: room.id, secretHash };
}

function mapGuestRoomMessage(row) {
  return {
    id: row.id,
    clientMessageId: row.client_message_id,
    seq: Number(row.seq),
    roomId: row.room_id,
    senderId: row.sender_device_id,
    senderName: row.sender_name,
    text: row.body,
    createdAt: row.created_at,
    status: "sent",
  };
}

async function listGuestRoomMessages(url, env, roomId, room) {
  const afterText = url.searchParams.get("after") || "0";
  if (!/^\d{1,16}$/.test(afterText) || !Number.isSafeInteger(Number(afterText))) {
    throw new HttpError(400, "La posición de sincronización no es válida.");
  }
  const after = Number(afterText);
  const result = await env.DB.prepare(
    "SELECT id, seq, room_id, client_message_id, sender_device_id, sender_name, body, created_at " +
    "FROM guest_room_messages WHERE room_id = ? AND seq > ? ORDER BY seq ASC LIMIT 100",
  ).bind(room.id, after).all();
  const messages = (result.results || []).map(mapGuestRoomMessage);
  return response({ messages, cursor: messages.at(-1)?.seq || after, hasMore: messages.length === 100 });
}

async function sendGuestRoomMessages(request, env, room, roomId) {
  const body = await readJson(request);
  if (Object.keys(body).join(",") !== "messages" || !Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 20) {
    throw new HttpError(400, "Envía entre 1 y 20 mensajes por lote.");
  }
  const seen = new Set();
  const messages = body.messages.map(item => {
    if (!isPlainObject(item) || Object.keys(item).sort().join(",") !== "clientMessageId,deviceId,displayName,text" ||
        typeof item.clientMessageId !== "string" || !UUID_RE.test(item.clientMessageId) ||
        typeof item.deviceId !== "string" || !UUID_RE.test(item.deviceId) ||
        typeof item.displayName !== "string" || item.displayName.length > 48 ||
        typeof item.text !== "string" || item.text.length > 2000) {
      throw new HttpError(400, "Hay un mensaje con formato no válido.");
    }
    const displayName = validateDisplayName(item.displayName);
    const text = item.text.normalize("NFC").trim();
    if (!displayName || displayName.length > 32) throw new HttpError(400, "El apodo debe tener entre 1 y 32 caracteres.");
    if (!text) throw new HttpError(400, "El mensaje no puede estar vacío.");
    if (seen.has(item.clientMessageId)) throw new HttpError(400, "Hay identificadores de mensaje repetidos.");
    seen.add(item.clientMessageId);
    return { clientMessageId: item.clientMessageId, deviceId: item.deviceId, displayName, text };
  });
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  await enforceRateLimit(request, env, "guest-room-send", room.id, 60, 60 * 1000);
  await enforceRateLimit(request, env, "guest-room-send-ip", ip, 120, 60 * 1000);
  const output = [];
  for (const item of messages) {
    const createdAt = new Date().toISOString();
    await env.DB.prepare(
      "INSERT INTO guest_room_messages(id, room_id, client_message_id, sender_device_id, sender_name, body, created_at) " +
      "VALUES(?, ?, ?, ?, ?, ?, ?) ON CONFLICT(room_id, client_message_id) DO NOTHING",
    ).bind(crypto.randomUUID(), roomId, item.clientMessageId, item.deviceId, item.displayName, item.text, createdAt).run();
    const row = await env.DB.prepare(
      "SELECT id, seq, room_id, client_message_id, sender_device_id, sender_name, body, created_at " +
      "FROM guest_room_messages WHERE room_id = ? AND client_message_id = ? LIMIT 1",
    ).bind(roomId, item.clientMessageId).first();
    if (!row || row.body !== item.text || row.sender_device_id !== item.deviceId || row.sender_name !== item.displayName) {
      throw new HttpError(409, "Ese mensaje ya se registró con otros datos.");
    }
    output.push(mapGuestRoomMessage(row));
  }
  return response({ messages: output });
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (request.method === "GET" && path === "/v1/model-resume") return resolveModelResume(url);
  if (request.method === "GET" && path === "/v1/health") {
    const result = await env.DB.prepare("SELECT 1 AS ok").first();
    if (!result?.ok) throw new Error("Database health check failed");
    return response({ status: "ok", service: "guardian-messaging", storage: "cloudflare-d1", sponsoredData: "not-authorized" });
  }
  if (request.method === "POST" && path === "/v1/auth/register") return register(request, env);
  if (request.method === "POST" && path === "/v1/auth/login") return login(request, env);
  if (request.method === "POST" && path === "/v1/rooms") return createGuestRoom(request, env);
  let guestRoomMatch = /^\/v1\/rooms\/([^/]+)\/messages$/.exec(path);
  if (request.method === "GET" && guestRoomMatch) {
    const roomId = decodeURIComponent(guestRoomMatch[1]);
    const room = await authorizeGuestRoom(request, env, roomId);
    return listGuestRoomMessages(url, env, roomId, room);
  }
  guestRoomMatch = /^\/v1\/rooms\/([^/]+)\/messages\/batch$/.exec(path);
  if (request.method === "POST" && guestRoomMatch) {
    const roomId = decodeURIComponent(guestRoomMatch[1]);
    const room = await authorizeGuestRoom(request, env, roomId);
    return sendGuestRoomMessages(request, env, room, roomId);
  }
  if (!path.startsWith("/v1/")) return env.ASSETS.fetch(request);

  const user = await authenticate(request, env);
  if (request.method === "DELETE" && path === "/v1/account") return deleteAccount(request, env, user);
  if (request.method === "GET" && path === "/v1/users") return searchUsers(url, env, user);
  if (request.method === "GET" && path === "/v1/conversations") return listConversations(env, user);
  if (request.method === "POST" && path === "/v1/conversations") return createConversation(request, env, user);
  if (request.method === "GET" && path === "/v1/sync") return syncEvents(url, env, user);
  let match = /^\/v1\/conversations\/([^/]+)\/messages\/batch$/.exec(path);
  if (request.method === "POST" && match) return sendMessages(request, env, user, decodeURIComponent(match[1]));
  match = /^\/v1\/conversations\/([^/]+)\/read$/.exec(path);
  if (request.method === "POST" && match) return markRead(request, env, user, decodeURIComponent(match[1]));
  throw new HttpError(404, "No encontramos esa ruta.");
}

function allowedOrigins(env) {
  const configured = String(env.ALLOWED_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);
  return new Set(configured.length ? configured : DEFAULT_ORIGINS);
}

function addCorsHeaders(result, origin, allowed) {
  const headers = new Headers(result.headers);
  headers.set("Vary", "Origin");
  if (origin && allowed.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
    headers.set("Access-Control-Max-Age", "86400");
  }
  return new Response(result.body, { status: result.status, statusText: result.statusText, headers });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const allowed = allowedOrigins(env);
    if (origin && !allowed.has(origin)) return response({ message: "Este origen no está autorizado." }, 403);
    if (request.method === "OPTIONS") return addCorsHeaders(response(null, 204), origin, allowed);
    try {
      return addCorsHeaders(await route(request, env), origin, allowed);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      if (status >= 500) console.error("Guardian messaging request failed", error?.name || "Error");
      return addCorsHeaders(response({ message: status === 500 ? "No se pudo completar la operación." : error.message }, status), origin, allowed);
    }
  },
};
