export const MESSAGE_STATUS = Object.freeze({
  PENDING: "pending",
  SENT: "sent",
  RECEIVED: "received",
  READ: "read",
});

export const STATUS_LABEL = Object.freeze({
  pending: "Pendiente en este dispositivo",
  sent: "Enviado al servidor",
  received: "Recibido",
  read: "Leído",
});

export function normalizeIdentifier(value) {
  return String(value || "").trim().toLowerCase();
}

function messageTime(value) {
  const time = value instanceof Date
    ? value.getTime()
    : typeof value === "number" ? value : Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

export function sortMessengerMessages(messages) {
  return [...messages].sort((a, b) => {
    const byTime = messageTime(a.createdAt) - messageTime(b.createdAt);
    if (byTime) return byTime;
    const aSequence = Number.isSafeInteger(a.serverSeq) ? a.serverSeq : null;
    const bSequence = Number.isSafeInteger(b.serverSeq) ? b.serverSeq : null;
    if (aSequence !== null && bSequence !== null && aSequence !== bSequence) return aSequence - bSequence;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

export function createQueuedMessage({ conversationId, senderId, text, now = Date.now(), id = crypto.randomUUID() }) {
  const body = String(text || "").trim();
  if (!conversationId) throw new TypeError("Selecciona una conversación.");
  if (!senderId) throw new TypeError("Inicia sesión para enviar mensajes.");
  if (!body || body.length > 2000) throw new TypeError("El mensaje debe tener entre 1 y 2000 caracteres.");
  return {
    id,
    clientMessageId: id,
    conversationId,
    senderId,
    text: body,
    createdAt: now,
    status: MESSAGE_STATUS.PENDING,
  };
}

export function applyMessageEvent(messages, event) {
  if (!event || !event.type || !event.payload) return messages;
  return applyMessageEvents(messages, [event]);
}

export function applyMessageEvents(messages, events) {
  if (!Array.isArray(events) || !events.length) return messages;
  const next = new Map(messages.map(message => [message.id, message]));
  const rank = { pending: 0, sent: 1, received: 2, read: 3 };
  for (const event of events) {
    if (!event || !event.type || !event.payload) continue;
    if (event.type === "message.created") {
      const incoming = event.payload.message;
      if (!incoming || !incoming.clientMessageId) continue;
      const current = next.get(incoming.clientMessageId);
      const incomingStatus = incoming.status || MESSAGE_STATUS.RECEIVED;
      const status = current && rank[current.status] > rank[incomingStatus] ? current.status : incomingStatus;
      next.set(incoming.clientMessageId, {
        ...current,
        ...incoming,
        id: incoming.clientMessageId,
        serverId: incoming.id,
        status,
      });
    } else if (event.type === "message.status") {
      const update = event.payload;
      const current = next.get(update.clientMessageId);
      if (current && [MESSAGE_STATUS.SENT, MESSAGE_STATUS.RECEIVED, MESSAGE_STATUS.READ].includes(update.status) &&
          rank[update.status] >= rank[current.status]) {
        next.set(current.id, { ...current, status: update.status });
      }
    }
  }
  return sortMessengerMessages([...next.values()]);
}
