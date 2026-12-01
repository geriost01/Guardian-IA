import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { buildServer } from "../dist/server.js";

class MemoryRepository {
  users = new Map();
  conversations = new Map();
  messages = new Map();
  events = new Map();
  nextSeq = 1;
  nextEvent = 1;

  async registerUser(user) {
    if (this.users.has(user.username)) return false;
    this.users.set(user.username, user);
    return true;
  }
  async userByUsername(username) { return this.users.get(username) || null; }
  async userById(userId) { return [...this.users.values()].find(user => user.id === userId) || null; }
  async deleteUser(userId) {
    const user = await this.userById(userId);
    if (!user) return false;
    const conversationIds = new Set([...this.conversations.values()]
      .filter(conversation => conversation.members.includes(userId)).map(conversation => conversation.id));
    for (const id of conversationIds) this.conversations.delete(id);
    for (const [id, message] of this.messages) if (conversationIds.has(message.conversationId)) this.messages.delete(id);
    for (const [id, events] of this.events) {
      const remaining = events.filter(event => !conversationIds.has(event.conversationId));
      if (remaining.length) this.events.set(id, remaining);
      else this.events.delete(id);
    }
    this.users.delete(user.username);
    return true;
  }
  async searchUsers(query, excluded) {
    return [...this.users.values()].filter(user => user.id !== excluded && user.username.startsWith(query))
      .slice(0, 12).map(user => ({ id: user.id, username: user.username, displayName: user.displayName }));
  }
  async createConversation(userId, otherId) {
    const key = [userId, otherId].sort().join(":");
    let conversation = [...this.conversations.values()].find(item => item.key === key);
    if (!conversation) {
      conversation = { id: randomUUID(), key, members: [userId, otherId], createdAt: new Date().toISOString() };
      this.conversations.set(conversation.id, conversation);
    }
    const partner = [...this.users.values()].find(user => user.id === otherId);
    return { id: conversation.id, partnerId: otherId, partnerUsername: partner.username, partnerName: partner.displayName, updatedAt: conversation.createdAt };
  }
  async listConversations(userId) {
    const items = [];
    for (const conversation of this.conversations.values()) {
      if (!conversation.members.includes(userId)) continue;
      const partner = [...this.users.values()].find(user => user.id !== userId && conversation.members.includes(user.id));
      items.push({ id: conversation.id, partnerId: partner.id, partnerUsername: partner.username, partnerName: partner.displayName, updatedAt: conversation.createdAt });
    }
    return items;
  }
  addEvent(userId, type, conversationId, message, payload) {
    const list = this.events.get(userId) || [];
    list.push({ id: this.nextEvent++, type, conversationId, messageId: message.id, payload });
    this.events.set(userId, list);
  }
  async addMessage(userId, conversationId, clientMessageId, text) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation || !conversation.members.includes(userId)) throw Object.assign(new Error("No access"), { statusCode: 404 });
    let message = [...this.messages.values()].find(item => item.senderId === userId && item.clientMessageId === clientMessageId);
    const inserted = !message;
    if (message && (message.conversationId !== conversationId || message.text !== text)) throw Object.assign(new Error("Duplicate mismatch"), { statusCode: 409 });
    if (!message) {
      message = {
        id: randomUUID(), clientMessageId, serverSeq: this.nextSeq++, conversationId, senderId: userId,
        text, createdAt: new Date().toISOString(), status: "sent",
      };
      this.messages.set(message.id, message);
    }
    const notifyUserIds = conversation.members.filter(id => id !== userId);
    if (inserted) {
      for (const participantId of conversation.members) {
        const participant = [...this.users.values()].find(user => user.id === participantId);
        const otherParticipant = [...this.users.values()].find(user => user.id !== participantId && conversation.members.includes(user.id));
        const sender = [...this.users.values()].find(user => user.id === userId);
        this.addEvent(participantId, "message.created", conversationId, message, {
          message: { ...message },
          conversationTitle: participantId === userId ? otherParticipant.displayName : sender.displayName,
        });
      }
    }
    return { message: { ...message }, notifyUserIds };
  }
  async syncEvents(userId, after, limit) {
    const all = (this.events.get(userId) || []).filter(event => event.id > after).slice(0, limit);
    const output = [];
    const notifyUserIds = new Set();
    for (const event of all) {
      let payload = structuredClone(event.payload);
      if (event.type === "message.created") {
        const message = this.messages.get(event.messageId);
        if (message && message.senderId !== userId && message.status === "sent") {
          message.status = "received";
          const conversation = this.conversations.get(message.conversationId);
          for (const recipient of conversation.members.filter(id => id !== message.senderId)) {
            this.addEvent(message.senderId, "message.status", message.conversationId, message, {
              clientMessageId: message.clientMessageId, conversationId: message.conversationId,
              status: "received", serverSeq: message.serverSeq,
            });
            notifyUserIds.add(message.senderId);
            break;
          }
        }
        if (message) payload = { ...payload, message: { ...message } };
      }
      output.push({ id: event.id, type: event.type, conversationId: event.conversationId, payload });
    }
    return {
      events: output,
      cursor: output.length ? output.at(-1).id : after,
      notifyUserIds: [...notifyUserIds],
    };
  }
  async markRead(userId, conversationId, throughSeq) {
    const conversation = this.conversations.get(conversationId);
    if (!conversation || !conversation.members.includes(userId)) throw Object.assign(new Error("No access"), { statusCode: 404 });
    let updated = 0;
    const notifyUserIds = new Set();
    for (const message of this.messages.values()) {
      if (message.conversationId === conversationId && message.senderId !== userId && message.serverSeq <= throughSeq && message.status === "received") {
        message.status = "read";
        this.addEvent(message.senderId, "message.status", conversationId, message, {
          clientMessageId: message.clientMessageId, conversationId, status: "read", serverSeq: message.serverSeq,
        });
        notifyUserIds.add(message.senderId);
        updated++;
      }
    }
    return { updated, notifyUserIds: [...notifyUserIds] };
  }
  async participantIds(conversationId) { return this.conversations.get(conversationId)?.members || []; }
}

test("two users register, chat, receive an idempotent message, and send read receipts", async t => {
  const repository = new MemoryRepository();
  const app = await buildServer({ repository, jwtSecret: "test-secret-longer-than-thirty-two-characters", logger: false });
  t.after(() => app.close());

  const aliceRegister = await app.inject({
    method: "POST", url: "/v1/auth/register",
    payload: { username: "Alice_Cali", displayName: "Ana", password: "una-clave-larga-123" },
  });
  assert.equal(aliceRegister.statusCode, 201);
  const alice = aliceRegister.json();
  assert.equal(alice.user.username, "alice_cali");
  assert.equal("passwordHash" in alice.user, false);

  const bobRegister = await app.inject({
    method: "POST", url: "/v1/auth/register",
    payload: { username: "bob_cali", displayName: "Beto", password: "otra-clave-larga-456" },
  });
  assert.equal(bobRegister.statusCode, 201);
  const bob = bobRegister.json();

  const failedLogin = await app.inject({
    method: "POST", url: "/v1/auth/login",
    payload: { username: "alice_cali", password: "incorrecta" },
  });
  assert.equal(failedLogin.statusCode, 401);

  const auth = token => ({ authorization: "Bearer " + token });
  const search = await app.inject({ method: "GET", url: "/v1/users?query=bob", headers: auth(alice.token) });
  assert.equal(search.statusCode, 200);
  assert.equal(search.json().users[0].username, "bob_cali");

  const firstConversation = await app.inject({
    method: "POST", url: "/v1/conversations", headers: auth(alice.token), payload: { username: "bob_cali" },
  });
  const secondConversation = await app.inject({
    method: "POST", url: "/v1/conversations", headers: auth(bob.token), payload: { username: "alice_cali" },
  });
  assert.equal(firstConversation.statusCode, 200);
  assert.equal(firstConversation.json().conversation.id, secondConversation.json().conversation.id);
  const conversationId = firstConversation.json().conversation.id;

  const clientMessageId = randomUUID();
  const sendPayload = { messages: [{ clientMessageId, text: "  Hola desde Cali  " }] };
  const firstSend = await app.inject({
    method: "POST", url: "/v1/conversations/" + conversationId + "/messages/batch",
    headers: auth(alice.token), payload: sendPayload,
  });
  assert.equal(firstSend.statusCode, 200);
  assert.equal(firstSend.json().messages[0].text, "Hola desde Cali");
  assert.equal(firstSend.json().messages[0].status, "sent");

  const retrySend = await app.inject({
    method: "POST", url: "/v1/conversations/" + conversationId + "/messages/batch",
    headers: auth(alice.token), payload: sendPayload,
  });
  assert.equal(retrySend.statusCode, 200);
  assert.equal(retrySend.json().messages[0].id, firstSend.json().messages[0].id);
  assert.equal(repository.messages.size, 1);

  const senderBeforeDelivery = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: auth(alice.token) });
  const sentCopy = senderBeforeDelivery.json().events.find(event => event.type === "message.created");
  assert.equal(sentCopy.payload.message.status, "sent");
  assert.equal(senderBeforeDelivery.json().events.some(event => event.type === "message.status"), false);

  const bobSync = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: auth(bob.token) });
  assert.equal(bobSync.statusCode, 200);
  assert.equal(bobSync.json().events[0].type, "message.created");
  assert.equal(bobSync.json().events[0].payload.message.status, "received");
  assert.equal(bobSync.json().events[0].payload.conversationTitle, "Ana");

  const aliceSync = await app.inject({
    method: "GET", url: "/v1/sync?after=" + senderBeforeDelivery.json().cursor, headers: auth(alice.token),
  });
  assert.equal(aliceSync.json().events.some(event => event.type === "message.status" && event.payload.status === "received"), true);
  const secondDeviceSync = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: auth(alice.token) });
  const restoredMessage = secondDeviceSync.json().events.find(event => event.type === "message.created");
  assert.equal(restoredMessage.payload.message.clientMessageId, clientMessageId);
  assert.equal(restoredMessage.payload.message.text, "Hola desde Cali");
  assert.equal(restoredMessage.payload.conversationTitle, "Beto");
  assert.equal(restoredMessage.payload.message.status, "received");
  assert.equal(secondDeviceSync.json().events.filter(event => event.type === "message.created").length, 1);

  const read = await app.inject({
    method: "POST", url: "/v1/conversations/" + conversationId + "/read",
    headers: auth(bob.token), payload: { throughSeq: firstSend.json().messages[0].serverSeq },
  });
  assert.equal(read.statusCode, 200);
  assert.equal(read.json().updated, 1);

  const readSync = await app.inject({
    method: "GET", url: "/v1/sync?after=" + aliceSync.json().cursor, headers: auth(alice.token),
  });
  assert.equal(readSync.json().events[0].payload.status, "read");
});

test("messages and user search require an authenticated participant", async t => {
  const repository = new MemoryRepository();
  const app = await buildServer({ repository, jwtSecret: "test-secret-longer-than-thirty-two-characters", logger: false });
  t.after(() => app.close());

  const response = await app.inject({ method: "GET", url: "/v1/conversations" });
  assert.equal(response.statusCode, 401);
});

test("account deletion requires password reauthentication and removes the account", async t => {
  const repository = new MemoryRepository();
  const app = await buildServer({ repository, jwtSecret: "test-secret-longer-than-thirty-two-characters", logger: false });
  t.after(() => app.close());
  const registered = await app.inject({
    method: "POST", url: "/v1/auth/register",
    payload: { username: "ana_delete", displayName: "Ana", password: "una-clave-larga-123" },
  });
  const account = registered.json();
  const headers = { authorization: "Bearer " + account.token };
  const rejected = await app.inject({ method: "DELETE", url: "/v1/account", headers, payload: { password: "incorrecta" } });
  assert.equal(rejected.statusCode, 401);
  assert.ok(await repository.userById(account.user.id));

  const deleted = await app.inject({ method: "DELETE", url: "/v1/account", headers, payload: { password: "una-clave-larga-123" } });
  assert.equal(deleted.statusCode, 204);
  assert.equal(await repository.userById(account.user.id), null);
  const login = await app.inject({
    method: "POST", url: "/v1/auth/login",
    payload: { username: "ana_delete", password: "una-clave-larga-123" },
  });
  assert.equal(login.statusCode, 401);
});

test("authenticated WebSocket only signals a recipient when a message arrives", async () => {
  const repository = new MemoryRepository();
  const app = await buildServer({ repository, jwtSecret: "test-secret-longer-than-thirty-two-characters", logger: false });
  const sockets = [];
  try {
    const origin = await app.listen({ host: "127.0.0.1", port: 0 });
    const base = new URL(origin);
    base.protocol = "ws:";
    for (const protocols of [["guardian.v1"], ["guardian.v1", "bearer.invalid"]]) {
      const rejected = new WebSocket(new URL("/v1/socket", base), protocols);
      sockets.push(rejected);
      const code = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("WebSocket sin credenciales no se cerró a tiempo.")), 3000);
        rejected.addEventListener("close", event => { clearTimeout(timer); resolve(event.code); }, { once: true });
        rejected.addEventListener("error", () => { clearTimeout(timer); reject(new Error("El WebSocket rechazado falló antes de cerrar.")); }, { once: true });
      });
      assert.equal(code, 1008);
    }
    const register = async (username, displayName) => {
      const response = await app.inject({
        method: "POST", url: "/v1/auth/register",
        payload: { username, displayName, password: "una-clave-larga-123" },
      });
      assert.equal(response.statusCode, 201);
      return response.json();
    };
    const alice = await register("ana_socket", "Ana");
    const bob = await register("beto_socket", "Beto");
    const conversation = await app.inject({
      method: "POST", url: "/v1/conversations",
      headers: { authorization: `Bearer ${alice.token}` }, payload: { username: "beto_socket" },
    });
    const waitForMessage = socket => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("WebSocket no envió la señal a tiempo.")), 3000);
      socket.addEventListener("message", event => { clearTimeout(timer); resolve(String(event.data)); }, { once: true });
    });
    const connect = async token => {
      const socket = new WebSocket(new URL("/v1/socket", base), ["guardian.v1", `bearer.${token}`]);
      sockets.push(socket);
      const firstMessage = waitForMessage(socket);
      await new Promise((resolve, reject) => {
        socket.addEventListener("open", resolve, { once: true });
        socket.addEventListener("error", () => reject(new Error("No se pudo abrir el WebSocket autenticado.")), { once: true });
      });
      assert.equal(JSON.parse(await firstMessage).type, "ready");
      return socket;
    };
    const aliceSocket = await connect(alice.token);
    const bobSocket = await connect(bob.token);
    const bobSignal = waitForMessage(bobSocket);
    const send = await app.inject({
      method: "POST",
      url: `/v1/conversations/${conversation.json().conversation.id}/messages/batch`,
      headers: { authorization: `Bearer ${alice.token}` },
      payload: { messages: [{ clientMessageId: randomUUID(), text: "Señal de prueba" }] },
    });
    assert.equal(send.statusCode, 200);
    assert.deepEqual(JSON.parse(await bobSignal), { type: "sync" });
    assert.equal(aliceSocket.readyState, WebSocket.OPEN);
  } finally {
    for (const socket of sockets) socket.close();
    await app.close();
  }
});
