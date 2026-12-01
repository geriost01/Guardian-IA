import { readAll, readMany, write, remove, clearStore, writeAtomic } from "../storage.js";
import { applyMessageEvents, MESSAGE_STATUS, sortMessengerMessages } from "./contracts.js";

export async function saveMessengerSetting(id, value) {
  await write("messenger-settings", { id, value });
}

export async function getMessengerSettings() {
  return Object.fromEntries((await readAll("messenger-settings")).map(item => [item.id, item.value]));
}

export async function saveMessengerSession(session) {
  await write("messenger-session", { id: "active", ...session });
}

export async function getMessengerSession() {
  return (await readAll("messenger-session")).find(item => item.id === "active") || null;
}

export async function clearMessengerSession() {
  await remove("messenger-session", "active");
}

export async function clearMessengerAccountData(accountId) {
  const [conversations, messages, outbox] = await Promise.all([
    readAll("messenger-conversations"),
    readAll("messenger-messages"),
    readAll("messenger-outbox"),
  ]);
  const conversationIds = new Set(conversations
    .filter(item => item.accountId === accountId)
    .map(item => item.id));
  const isAccountMessage = item => item.accountId === accountId || conversationIds.has(item.conversationId) || item.senderId === accountId;
  const isAccountConversation = item => conversationIds.has(item.id);
  const isAccountOutboxMessage = item => item.accountId === accountId || conversationIds.has(item.conversationId) || item.senderId === accountId;
  const clears = [
    conversations.length && conversations.every(isAccountConversation) ? "messenger-conversations" : null,
    messages.length && messages.every(isAccountMessage) ? "messenger-messages" : null,
    outbox.length && outbox.every(isAccountOutboxMessage) ? "messenger-outbox" : null,
  ].filter(Boolean);
  const clearSet = new Set(clears);
  const deletes = [
    ...conversations.filter(item => !clearSet.has("messenger-conversations") && isAccountConversation(item))
      .map(item => ({ store: "messenger-conversations", id: item.id })),
    ...messages.filter(item => !clearSet.has("messenger-messages") && isAccountMessage(item))
      .map(item => ({ store: "messenger-messages", id: item.id })),
    ...outbox.filter(item => !clearSet.has("messenger-outbox") && isAccountOutboxMessage(item))
      .map(item => ({ store: "messenger-outbox", id: item.id })),
    { store: "messenger-session", id: "active" },
    { store: "messenger-settings", id: "sync-cursor:" + accountId },
  ];
  try { await writeAtomic([], deletes, clears); }
  catch (error) {
    for (const store of clears) await clearStore(store);
    for (const item of deletes) await remove(item.store, item.id);
    if (!deletes.length && !clears.length) throw error;
  }
}

export async function saveMessengerConversation(conversation) {
  await write("messenger-conversations", conversation);
  return conversation;
}

export async function listMessengerConversations() {
  return (await readAll("messenger-conversations")).sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
}

export async function listMessengerMessages(conversationId) {
  return sortMessengerMessages((await readAll("messenger-messages"))
    .filter(message => message.conversationId === conversationId));
}

export async function queueMessengerMessage(message) {
  await writeAtomic([
    { store: "messenger-messages", value: message },
    { store: "messenger-outbox", value: message },
  ]);
  return message;
}

export async function pendingMessengerMessages() {
  return (await readAll("messenger-outbox")).sort((a, b) => a.createdAt - b.createdAt);
}

export async function markMessengerSent(clientMessageId, serverMessage = {}) {
  const current = (await readAll("messenger-messages")).find(message => message.id === clientMessageId);
  if (!current) return null;
  const ranks = { pending: 0, sent: 1, received: 2, read: 3 };
  const confirmedStatus = serverMessage.status || MESSAGE_STATUS.SENT;
  const status = ranks[confirmedStatus] > ranks[current.status] ? confirmedStatus : current.status;
  const next = { ...current, ...serverMessage, id: clientMessageId, serverId: serverMessage.id || current.serverId, status };
  await writeAtomic(
    [{ store: "messenger-messages", value: next }],
    [{ store: "messenger-outbox", id: clientMessageId }],
  );
  return next;
}

export async function applyMessengerServerEvents(events, accountId) {
  if (!Array.isArray(events) || !events.length) return [];
  const touchedMessageIds = new Set();
  const messageIdsToRead = new Set();
  const conversationsById = new Map();
  for (const event of events) {
    if (event?.type === "message.created" && event.payload?.message) {
      const message = event.payload.message;
      if (message.clientMessageId) touchedMessageIds.add(message.clientMessageId);
      // A friend's new message cannot have a local pending/read state to preserve.
      // Read only own echoes, where a queued message may already exist, and status events.
      if (message.clientMessageId && message.senderId === accountId) messageIdsToRead.add(message.clientMessageId);
      if (message.conversationId) {
        conversationsById.set(message.conversationId, {
          id: message.conversationId,
          accountId,
          title: event.payload.conversationTitle || "Conversación",
          updatedAt: message.createdAt,
        });
      }
    } else if (event?.type === "message.status" && event.payload?.clientMessageId) {
      touchedMessageIds.add(event.payload.clientMessageId);
      messageIdsToRead.add(event.payload.clientMessageId);
    }
  }
  const all = await readMany("messenger-messages", [...messageIdsToRead]);
  const updated = applyMessageEvents(all, events);
  const originalById = new Map(all.map(message => [message.id, message]));
  const updatedById = new Map(updated.map(message => [message.id, message]));
  const puts = [];
  for (const id of touchedMessageIds) {
    const message = updatedById.get(id);
    if (!message) continue;
    const accountMessage = { ...message, accountId };
    const previous = originalById.get(id);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(accountMessage)) {
      puts.push({ store: "messenger-messages", value: accountMessage });
    }
  }
  for (const conversation of conversationsById.values()) puts.push({ store: "messenger-conversations", value: conversation });
  await writeAtomic(puts);
  return updated;
}

export function applyMessengerServerEvent(event, accountId) {
  return applyMessengerServerEvents([event], accountId);
}

export async function saveSyncCursor(cursor, accountId = "anonymous") {
  await saveMessengerSetting("sync-cursor:" + accountId, Number(cursor) || 0);
}

export async function getSyncCursor(accountId = "anonymous") {
  const settings = await getMessengerSettings();
  return Number(settings["sync-cursor:" + accountId]) || 0;
}

export async function saveSharedRoom(room) {
  await write("messenger-room", { id: "active", ...room });
}

export async function getSharedRoom() {
  return (await readAll("messenger-room")).find(item => item.id === "active") || null;
}

export async function clearSharedRoom() {
  await remove("messenger-room", "active");
}

export async function listSharedRoomMessages(roomId) {
  return (await readAll("messenger-room-messages"))
    .filter(message => message.roomId === roomId)
    .sort((a, b) => (Date.parse(a.createdAt) || Number(a.createdAt) || 0) - (Date.parse(b.createdAt) || Number(b.createdAt) || 0) || Number(a.seq || 0) - Number(b.seq || 0));
}

export async function saveSharedRoomMessages(messages) {
  if (!Array.isArray(messages) || !messages.length) return;
  await writeAtomic(messages.map(message => ({
    store: "messenger-room-messages",
    value: { ...message, id: `${message.roomId}:${message.clientMessageId}` },
  })));
}
