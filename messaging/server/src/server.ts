import Fastify, { LogController, type FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { MessagingRepository, UserRecord } from "./types.js";

type SocketLike = {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: string, handler: (...args: unknown[]) => void): void;
};

type ServerOptions = {
  repository: MessagingRepository;
  jwtSecret: string;
  allowedOrigins?: string[];
  logger?: boolean;
};

const usernamePattern = /^[a-z0-9_]{3,24}$/;
const nameLength = 48;
const maxMessageLength = 2000;
const statusError = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });
const normalizeUsername = (value: string) => value.normalize("NFKC").trim().toLowerCase();

function derivePassword(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derivePassword(password, salt);
  return "scrypt$32768$8$1$" + salt.toString("hex") + "$" + key.toString("hex");
}

async function verifyPassword(password: string, encoded: string) {
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const n = Number(parts[1]), r = Number(parts[2]), p = Number(parts[3]);
  if (n !== 32768 || r !== 8 || p !== 1 || !/^[0-9a-f]{32}$/.test(parts[4]) || !/^[0-9a-f]{128}$/.test(parts[5])) return false;
  const actual = await derivePassword(password, Buffer.from(parts[4], "hex"));
  const expected = Buffer.from(parts[5], "hex");
  return timingSafeEqual(actual, expected);
}

function cleanPublicUser(user: UserRecord) {
  return { id: user.id, username: user.username, displayName: user.displayName };
}

function validateDisplayName(value: unknown) {
  if (typeof value !== "string") return "";
  return value.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, nameLength);
}

export async function buildServer(options: ServerOptions): Promise<FastifyInstance> {
  if (!options.jwtSecret || options.jwtSecret.length < 32) throw new Error("JWT_SECRET debe tener al menos 32 caracteres.");
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 64 * 1024,
    logController: new LogController({ disableRequestLogging: true }),
  });
  const allowedOrigins = new Set(options.allowedOrigins || [
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ]);
  const sockets = new Map<string, Set<SocketLike>>();

  await app.register(cors, {
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) callback(null, true);
      else callback(null, false);
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "Idempotency-Key"],
  });
  await app.register(jwt, { secret: options.jwtSecret });
  await app.register(rateLimit, { global: true, max: 60, timeWindow: "1 minute" });
  await app.register(websocket);

  function signal(userIds: string[]) {
    for (const userId of new Set(userIds)) {
      for (const socket of sockets.get(userId) || []) {
        if (socket.readyState === 1) {
          try { socket.send(JSON.stringify({ type: "sync" })); } catch {}
        }
      }
    }
  }

  async function authenticated(request: any, reply: any): Promise<string | null> {
    let userId: unknown;
    try {
      await request.jwtVerify();
      userId = request.user && request.user.sub;
    } catch {
      reply.code(401).send({ message: "Inicia sesión para continuar." });
      return null;
    }
    if (typeof userId !== "string" || !await options.repository.userById(userId)) {
      reply.code(401).send({ message: "Inicia sesión para continuar." });
      return null;
    }
    return userId;
  }

  app.get("/v1/health", async () => ({ status: "ok", service: "guardian-messaging", sponsoredData: "not-authorized" }));

  app.post<{ Body: { username: string; displayName: string; password: string } }>("/v1/auth/register", {
    config: { rateLimit: { max: 5, timeWindow: "1 hour" } },
    schema: {
      body: {
        type: "object", additionalProperties: false, required: ["username", "displayName", "password"],
        properties: {
          username: { type: "string", minLength: 3, maxLength: 24 },
          displayName: { type: "string", minLength: 1, maxLength: 48 },
          password: { type: "string", minLength: 12, maxLength: 128 },
        },
      },
    },
  }, async (request, reply) => {
    const username = normalizeUsername(request.body.username);
    const displayName = validateDisplayName(request.body.displayName);
    if (!usernamePattern.test(username)) return reply.code(400).send({ message: "El identificador solo admite letras, números y guion bajo." });
    if (!displayName) return reply.code(400).send({ message: "Escribe el nombre que verán tus contactos." });
    const user: UserRecord = {
      id: randomUUID(),
      username,
      displayName,
      passwordHash: await hashPassword(request.body.password),
    };
    const created = await options.repository.registerUser(user);
    if (!created) return reply.code(409).send({ message: "Ese identificador ya está ocupado." });
    const token = app.jwt.sign({ sub: user.id, username }, { expiresIn: "12h" });
    return reply.code(201).send({ token, user: cleanPublicUser(user) });
  });

  app.post<{ Body: { username: string; password: string } }>("/v1/auth/login", {
    config: { rateLimit: { max: 8, timeWindow: "15 minutes" } },
    schema: {
      body: {
        type: "object", additionalProperties: false, required: ["username", "password"],
        properties: {
          username: { type: "string", minLength: 3, maxLength: 24 },
          password: { type: "string", minLength: 1, maxLength: 128 },
        },
      },
    },
  }, async (request, reply) => {
    const username = normalizeUsername(request.body.username);
    const user = await options.repository.userByUsername(username);
    if (!user) {
      await derivePassword(request.body.password, Buffer.alloc(16, 7));
      return reply.code(401).send({ message: "Identificador o contraseña no válidos." });
    }
    if (!await verifyPassword(request.body.password, user.passwordHash)) {
      return reply.code(401).send({ message: "Identificador o contraseña no válidos." });
    }
    const token = app.jwt.sign({ sub: user.id, username }, { expiresIn: "12h" });
    return { token, user: cleanPublicUser(user) };
  });

  app.delete<{ Body: { password: string } }>("/v1/account", {
    config: { rateLimit: { max: 3, timeWindow: "15 minutes" } },
    schema: {
      body: {
        type: "object", additionalProperties: false, required: ["password"],
        properties: { password: { type: "string", minLength: 1, maxLength: 128 } },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const user = await options.repository.userById(userId);
    if (!user || !await verifyPassword(request.body.password, user.passwordHash)) {
      return reply.code(401).send({ message: "La contraseña no coincide. La cuenta no se eliminó." });
    }
    const deleted = await options.repository.deleteUser(userId);
    if (!deleted) return reply.code(404).send({ message: "La cuenta ya no existe." });
    return reply.code(204).send();
  });

  app.get<{ Querystring: { query: string } }>("/v1/users", {
    schema: {
      querystring: {
        type: "object", additionalProperties: false, required: ["query"],
        properties: { query: { type: "string", minLength: 3, maxLength: 24, pattern: "^[a-zA-Z0-9_]+$" } },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const users = await options.repository.searchUsers(normalizeUsername(request.query.query), userId);
    return { users };
  });

  app.get("/v1/conversations", async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    return { conversations: await options.repository.listConversations(userId) };
  });

  app.post<{ Body: { username: string } }>("/v1/conversations", {
    schema: {
      body: {
        type: "object", additionalProperties: false, required: ["username"],
        properties: { username: { type: "string", minLength: 3, maxLength: 24, pattern: "^[a-zA-Z0-9_]+$" } },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const other = await options.repository.userByUsername(normalizeUsername(request.body.username));
    if (!other || other.id === userId) return reply.code(404).send({ message: "No encontramos ese usuario." });
    const conversation = await options.repository.createConversation(userId, other.id);
    return { conversation };
  });

  app.post<{ Params: { conversationId: string }; Body: { messages: Array<{ clientMessageId: string; text: string }> } }>("/v1/conversations/:conversationId/messages/batch", {
    schema: {
      params: { type: "object", required: ["conversationId"], properties: { conversationId: { type: "string", format: "uuid" } } },
      body: {
        type: "object", additionalProperties: false, required: ["messages"],
        properties: {
          messages: {
            type: "array", minItems: 1, maxItems: 20,
            items: {
              type: "object", additionalProperties: false, required: ["clientMessageId", "text"],
              properties: {
                clientMessageId: { type: "string", format: "uuid" },
                text: { type: "string", minLength: 1, maxLength: maxMessageLength },
              },
            },
          },
        },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const ids = request.body.messages.map(item => item.clientMessageId);
    if (new Set(ids).size !== ids.length) return reply.code(400).send({ message: "Hay identificadores de mensaje repetidos." });
    const inserted = [];
    const notify = new Set<string>();
    for (const item of request.body.messages) {
      const text = item.text.normalize("NFC").trim();
      if (!text) return reply.code(400).send({ message: "El mensaje no puede estar vacío." });
      const result = await options.repository.addMessage(userId, request.params.conversationId, item.clientMessageId, text);
      inserted.push(result.message);
      for (const recipient of result.notifyUserIds) notify.add(recipient);
    }
    signal([...notify]);
    return { messages: inserted };
  });

  app.get<{ Querystring: { after?: string } }>("/v1/sync", {
    schema: {
      querystring: {
        type: "object", additionalProperties: false,
        properties: { after: { type: "string", pattern: "^[0-9]{1,20}$" } },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const after = Number(request.query.after || 0);
    const result = await options.repository.syncEvents(userId, after, 100);
    signal(result.notifyUserIds);
    return { events: result.events, cursor: result.cursor, hasMore: result.events.length === 100 };
  });

  app.post<{ Params: { conversationId: string }; Body: { throughSeq: number } }>("/v1/conversations/:conversationId/read", {
    schema: {
      params: { type: "object", required: ["conversationId"], properties: { conversationId: { type: "string", format: "uuid" } } },
      body: {
        type: "object", additionalProperties: false, required: ["throughSeq"],
        properties: { throughSeq: { type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER } },
      },
    },
  }, async (request, reply) => {
    const userId = await authenticated(request, reply);
    if (!userId) return;
    const result = await options.repository.markRead(userId, request.params.conversationId, request.body.throughSeq);
    signal(result.notifyUserIds);
    return { updated: result.updated };
  });

  app.get("/v1/socket", { websocket: true }, (socket: SocketLike, request: any) => {
    const protocols = String(request.headers["sec-websocket-protocol"] || "").split(",").map((part: string) => part.trim());
    const bearer = protocols.find((part: string) => part.startsWith("bearer."));
    if (!bearer) return socket.close(1008, "Autenticación requerida");
    let payload: { sub?: string };
    try { payload = app.jwt.verify(bearer.slice("bearer.".length)) as { sub?: string }; }
    catch { return socket.close(1008, "Sesión no válida"); }
    if (!payload.sub) return socket.close(1008, "Sesión no válida");
    const userId = payload.sub;
    const connections = sockets.get(userId) || new Set<SocketLike>();
    if (connections.size >= 3) return socket.close(1008, "Límite de conexiones alcanzado");
    connections.add(socket);
    sockets.set(userId, connections);
    socket.send(JSON.stringify({ type: "ready" }));
    socket.on("close", () => {
      connections.delete(socket);
      if (!connections.size) sockets.delete(userId);
    });
    socket.on("message", (data: unknown) => {
      if (String(data) === "ping" && socket.readyState === 1) socket.send("pong");
    });
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (reply.sent) return;
    const statusCode = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    if (statusCode >= 500) request.log.error({ err: error }, "Messaging API failure");
    reply.code(statusCode).send({ message: statusCode === 500 ? "No se pudo completar la operación." : error.message });
  });

  return app;
}

export { statusError };
