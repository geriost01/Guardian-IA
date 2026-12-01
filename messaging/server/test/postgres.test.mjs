import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { PostgresMessagingRepository } from "../dist/database.js";
import { buildServer } from "../dist/server.js";

test("PostgreSQL schema and repository preserve idempotency and real delivery receipts", async t => {
  const engine = new PGlite();
  t.after(() => engine.close());
  const query = (sql, values = []) => values.length
    ? engine.query(sql, values)
    : engine.exec(sql).then(results => Array.isArray(results) ? results.at(-1) : results);
  const testPool = {
    query,
    connect: async () => ({ query, release() {} }),
    end: async () => engine.close(),
  };
  const repository = new PostgresMessagingRepository("postgres://test", testPool);
  await repository.migrate();

  const alice = { id: randomUUID(), username: "ana_cali", displayName: "Ana", passwordHash: "test-hash" };
  const bob = { id: randomUUID(), username: "beto_cali", displayName: "Beto", passwordHash: "test-hash" };
  const similar = { id: randomUUID(), username: "betoxcali", displayName: "Otro", passwordHash: "test-hash" };
  assert.equal(await repository.registerUser(alice), true);
  assert.equal(await repository.registerUser(bob), true);
  assert.equal(await repository.registerUser(similar), true);
  assert.equal(await repository.registerUser({ ...alice, id: randomUUID() }), false);

  const conversation = await repository.createConversation(alice.id, bob.id);
  const duplicateConversation = await repository.createConversation(bob.id, alice.id);
  assert.equal(duplicateConversation.id, conversation.id);
  assert.equal((await repository.listConversations(alice.id)).length, 1);
  assert.equal((await repository.searchUsers("bet", alice.id))[0].username, "beto_cali");
  assert.deepEqual((await repository.searchUsers("beto_", alice.id)).map(user => user.username), ["beto_cali"]);

  const clientMessageId = randomUUID();
  const first = await repository.addMessage(alice.id, conversation.id, clientMessageId, "Hola desde Cali");
  const retry = await repository.addMessage(alice.id, conversation.id, clientMessageId, "Hola desde Cali");
  assert.equal(first.message.id, retry.message.id);
  assert.equal(first.message.status, "sent");

  const prematureRead = await repository.markRead(bob.id, conversation.id, Number.MAX_SAFE_INTEGER);
  assert.deepEqual(prematureRead, { updated: 0, notifyUserIds: [] });
  const untouchedCursor = await query("SELECT last_read_seq FROM conversation_members WHERE conversation_id = $1 AND user_id = $2", [conversation.id, bob.id]);
  assert.equal(Number(untouchedCursor.rows[0].last_read_seq), 0);

  const senderBeforeDelivery = await repository.syncEvents(alice.id, 0, 100);
  assert.equal(senderBeforeDelivery.events[0].type, "message.created");
  assert.equal(senderBeforeDelivery.events[0].payload.message.status, "sent");

  const bobInbox = await repository.syncEvents(bob.id, 0, 100);
  assert.equal(bobInbox.events.length, 1);
  assert.equal(bobInbox.events[0].type, "message.created");
  assert.equal(bobInbox.events[0].payload.message.status, "received");
  assert.equal(bobInbox.events[0].payload.conversationTitle, "Ana");
  assert.equal(bobInbox.notifyUserIds.includes(alice.id), true);

  const aliceReceipt = await repository.syncEvents(alice.id, senderBeforeDelivery.cursor, 100);
  assert.equal(aliceReceipt.events[0].type, "message.status");
  assert.equal(aliceReceipt.events[0].payload.status, "received");
  assert.equal(aliceReceipt.notifyUserIds.length, 0);
  const secondDeviceSync = await repository.syncEvents(alice.id, 0, 100);
  assert.equal(secondDeviceSync.events[0].payload.message.clientMessageId, clientMessageId);
  assert.equal(secondDeviceSync.events[0].payload.message.text, "Hola desde Cali");
  assert.equal(secondDeviceSync.events[0].payload.conversationTitle, "Beto");
  assert.equal(secondDeviceSync.events[0].payload.message.status, "received");
  assert.equal(secondDeviceSync.events.filter(event => event.type === "message.created").length, 1);
  const repeatedBobSync = await repository.syncEvents(bob.id, 0, 100);
  assert.equal(repeatedBobSync.notifyUserIds.length, 0);

  const read = await repository.markRead(bob.id, conversation.id, first.message.serverSeq);
  assert.equal(read.updated, 1);
  assert.deepEqual(await repository.markRead(bob.id, conversation.id, first.message.serverSeq), { updated: 0, notifyUserIds: [] });
  const readReceipt = await repository.syncEvents(alice.id, aliceReceipt.cursor, 100);
  assert.equal(readReceipt.events[0].payload.status, "read");
});

test("Fastify routes deliver a message through the PostgreSQL engine", async t => {
  const engine = new PGlite();
  t.after(() => engine.close());
  const query = (sql, values = []) => values.length
    ? engine.query(sql, values)
    : engine.exec(sql).then(results => Array.isArray(results) ? results.at(-1) : results);
  const testPool = {
    query,
    connect: async () => ({ query, release() {} }),
    end: async () => {},
  };
  const repository = new PostgresMessagingRepository("postgres://test", testPool);
  await repository.migrate();
  const app = await buildServer({
    repository,
    jwtSecret: "test-secret-longer-than-thirty-two-characters",
    logger: false,
  });
  t.after(() => app.close());

  const register = async (username, displayName) => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/auth/register",
      payload: { username, displayName, password: "una-clave-larga-123" },
    });
    assert.equal(response.statusCode, 201);
    return response.json();
  };
  const alice = await register("ana_sql", "Ana");
  const bob = await register("beto_sql", "Beto");
  const headers = token => ({ authorization: "Bearer " + token });
  const created = await app.inject({
    method: "POST",
    url: "/v1/conversations",
    headers: headers(alice.token),
    payload: { username: "beto_sql" },
  });
  assert.equal(created.statusCode, 200);
  const conversationId = created.json().conversation.id;
  const clientMessageId = randomUUID();
  const send = () => app.inject({
    method: "POST",
    url: `/v1/conversations/${conversationId}/messages/batch`,
    headers: headers(alice.token),
    payload: { messages: [{ clientMessageId, text: "Hola desde el API" }] },
  });
  const first = await send();
  const retry = await send();
  assert.equal(first.statusCode, 200);
  assert.equal(retry.json().messages[0].id, first.json().messages[0].id);

  const senderBeforeDelivery = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: headers(alice.token) });
  assert.equal(senderBeforeDelivery.json().events[0].payload.message.status, "sent");
  const received = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: headers(bob.token) });
  assert.equal(received.json().events[0].payload.message.status, "received");
  const receipt = await app.inject({
    method: "GET", url: "/v1/sync?after=" + senderBeforeDelivery.json().cursor, headers: headers(alice.token),
  });
  assert.equal(receipt.json().events[0].payload.status, "received");
  const secondDeviceSync = await app.inject({ method: "GET", url: "/v1/sync?after=0", headers: headers(alice.token) });
  assert.equal(secondDeviceSync.json().events[0].payload.message.clientMessageId, clientMessageId);
  assert.equal(secondDeviceSync.json().events[0].payload.conversationTitle, "Beto");
  const read = await app.inject({
    method: "POST",
    url: `/v1/conversations/${conversationId}/read`,
    headers: headers(bob.token),
    payload: { throughSeq: first.json().messages[0].serverSeq },
  });
  assert.equal(read.json().updated, 1);
  const readReceipt = await app.inject({
    method: "GET",
    url: `/v1/sync?after=${receipt.json().cursor}`,
    headers: headers(alice.token),
  });
  assert.equal(readReceipt.json().events[0].payload.status, "read");

  const badDelete = await app.inject({
    method: "DELETE",
    url: "/v1/account",
    headers: headers(alice.token),
    payload: { password: "clave-equivocada" },
  });
  assert.equal(badDelete.statusCode, 401);
  assert.ok(await repository.userById(alice.user.id));
  const deleted = await app.inject({
    method: "DELETE",
    url: "/v1/account",
    headers: headers(alice.token),
    payload: { password: "una-clave-larga-123" },
  });
  assert.equal(deleted.statusCode, 204);
  assert.equal(await repository.userById(alice.user.id), null);
  const staleToken = await app.inject({ method: "GET", url: "/v1/users?query=beto", headers: headers(alice.token) });
  assert.equal(staleToken.statusCode, 401);
  const bobConversations = await app.inject({ method: "GET", url: "/v1/conversations", headers: headers(bob.token) });
  assert.deepEqual(bobConversations.json().conversations, []);
});
