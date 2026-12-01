import test from "node:test";
import assert from "node:assert/strict";
import { applyMessageEvent, applyMessageEvents, createQueuedMessage, MESSAGE_STATUS, normalizeIdentifier, sortMessengerMessages } from "../src/messaging/contracts.js";
import { defaultApiBase, MockSponsoredTransport, NetworkUnavailableError, OperatorAuthorizationRequired, SponsoredDataTransport, StandardInternetTransport, validateApiBase } from "../src/messaging/transports.js";

test("messages start pending and status events never downgrade delivery", () => {
  const pending = createQueuedMessage({
    conversationId: "chat-1", senderId: "user-1", text: "  hola  ", id: "client-1", now: 10,
  });
  assert.equal(pending.text, "hola");
  assert.equal(pending.status, MESSAGE_STATUS.PENDING);

  const sent = applyMessageEvent([pending], {
    type: "message.status", payload: { clientMessageId: "client-1", status: "sent" },
  });
  const received = applyMessageEvent(sent, {
    type: "message.status", payload: { clientMessageId: "client-1", status: "received" },
  });
  const oldReceipt = applyMessageEvent(received, {
    type: "message.status", payload: { clientMessageId: "client-1", status: "sent" },
  });
  assert.equal(oldReceipt[0].status, "received");
});

test("sync events are idempotent by client message identifier", () => {
  const first = applyMessageEvent([], {
    type: "message.created",
    payload: { message: { id: "server-1", clientMessageId: "client-1", conversationId: "chat-1", senderId: "user-2", text: "hey", createdAt: 12, status: "received" } },
  });
  const retry = applyMessageEvent(first, {
    type: "message.created",
    payload: { message: { id: "server-1", clientMessageId: "client-1", conversationId: "chat-1", senderId: "user-2", text: "hey", createdAt: 12, status: "received" } },
  });
  assert.equal(retry.length, 1);
  assert.equal(retry[0].text, "hey");
});

test("a large sync batch keeps message order, applies receipts, and never downgrades status", () => {
  const queued = createQueuedMessage({ conversationId: "chat-1", senderId: "user-1", text: "Hola", id: "own-1", now: 1 });
  const events = [{
    id: 1,
    type: "message.created",
    payload: { message: { id: "server-own", clientMessageId: "own-1", conversationId: "chat-1", senderId: "user-1", text: "Hola", createdAt: 1, serverSeq: 1, status: "sent" } },
  }, {
    id: 2,
    type: "message.status",
    payload: { clientMessageId: "own-1", status: "read" },
  }, {
    id: 3,
    type: "message.status",
    payload: { clientMessageId: "own-1", status: "received" },
  }];
  for (let index = 1; index <= 1000; index++) {
    const clientMessageId = `friend-${index}`;
    events.push({
      id: events.length + 1,
      type: "message.created",
      payload: { message: {
        id: `server-${index}`,
        clientMessageId,
        conversationId: "chat-1",
        senderId: "user-2",
        text: `Mensaje ${index}`,
        createdAt: 1_700_000_000_000 + index * 1000,
        serverSeq: index + 1,
        status: "received",
      } },
    });
    if (index % 2 === 0) {
      events.push({
        id: events.length + 1,
        type: "message.status",
        payload: { clientMessageId, status: "read" },
      });
    }
  }

  const result = applyMessageEvents([queued], events);
  assert.equal(result.length, 1001);
  assert.equal(result[0].id, "own-1");
  assert.equal(result[0].status, MESSAGE_STATUS.READ);
  assert.equal(result[1].id, "friend-1");
  assert.equal(result.at(-1).id, "friend-1000");
  assert.equal(result.find(message => message.id === "friend-2").status, MESSAGE_STATUS.READ);
  assert.equal(result.find(message => message.id === "friend-3").status, MESSAGE_STATUS.RECEIVED);
});

test("message history sorts numeric and ISO dates and uses server sequence for ties", () => {
  const base = Date.parse("2026-01-01T00:00:00.000Z");
  const input = [
    { id: "local-later", createdAt: base + 1000 },
    { id: "z-server-sequence-1", serverSeq: 1, createdAt: new Date(base).toISOString() },
    { id: "local-earlier", createdAt: new Date(base - 1000).toISOString() },
    { id: "a-server-sequence-2", serverSeq: 2, createdAt: new Date(base).toISOString() },
  ];
  assert.deepEqual(sortMessengerMessages(input).map(message => message.id), [
    "local-earlier", "z-server-sequence-1", "a-server-sequence-2", "local-later",
  ]);
});

test("identifier normalization handles case and surrounding spaces", () => {
  assert.equal(normalizeIdentifier("  Ana_Cali "), "ana_cali");
});

test("queued message validation blocks empty, oversized, or unaddressed messages", () => {
  assert.throws(() => createQueuedMessage({ conversationId: "c", senderId: "u", text: " " }));
  assert.throws(() => createQueuedMessage({ conversationId: "c", senderId: "u", text: "x".repeat(2001) }));
  assert.throws(() => createQueuedMessage({ senderId: "u", text: "hola" }));
});

test("API server URL accepts HTTPS and local development only", () => {
  assert.equal(validateApiBase("https://messages.example.test/"), "https://messages.example.test");
  assert.equal(validateApiBase("http://localhost:8788"), "http://localhost:8788");
  assert.throws(() => validateApiBase("http://messages.example.test"));
  assert.throws(() => validateApiBase("https://user:secret@example.test"));
});

test("single-origin Worker app selects its own host while Pages uses the Worker API", () => {
  assert.equal(defaultApiBase(new URL("https://rough-resonance-17b6.yilberel.workers.dev/")), "https://rough-resonance-17b6.yilberel.workers.dev");
  assert.equal(defaultApiBase(new URL("https://guardian-534.pages.dev/")), "https://rough-resonance-17b6.yilberel.workers.dev");
  assert.equal(defaultApiBase(new URL("http://localhost:4173/")), "");
  assert.equal(defaultApiBase(undefined), "");
});

test("unconfigured sponsored transport refuses to claim connectivity", () => {
  const transport = new SponsoredDataTransport({ operator: "tigo" });
  assert.equal(transport.availability().available, false);
  assert.equal(transport.availability().verified, false);
  assert.throws(() => transport.sendBatch("c", []), OperatorAuthorizationRequired);
});

test("mock sponsored route is explicitly a simulation and does not silently send", async () => {
  const mock = new MockSponsoredTransport({ routeAvailable: false });
  assert.equal(mock.isSimulation, true);
  await assert.rejects(mock.sendBatch("c", []), NetworkUnavailableError);
  const connected = new MockSponsoredTransport({
    exchange: async (_conversation, messages) => messages.map(message => ({ ...message, status: "received" })),
  });
  const result = await connected.sendBatch("c", [{ clientMessageId: "id" }]);
  assert.equal(result[0].status, "received");
});

test("standard transport retains a pending-safe network error", async () => {
  const transport = new StandardInternetTransport({
    baseUrl: "https://messages.example.test",
    fetchImpl: async () => { throw new Error("offline"); },
    WebSocketImpl: null,
  });
  await assert.rejects(transport.request("/v1/health"), error => {
    assert.ok(error instanceof NetworkUnavailableError);
    assert.match(error.message, /No se pudo contactar al servidor/);
    assert.doesNotMatch(error.message, /offline|fetch/i);
    assert.equal(error.cause?.message, "offline");
    return true;
  });
});
