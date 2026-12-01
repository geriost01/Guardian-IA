export const ROOM_API_BASE = "http://localhost:4173";
export const ROOM_ID = "11111111-1111-4111-8111-111111111111";

export function createRoomRelay() {
  const rooms = new Map();
  const messages = new Map();
  const byClientId = new Map();
  let sendAttempts = 0;
  let dropNextSendResponse = false;
  let nextGetGate = null;
  const getCounts = new Map();

  const json = (route, value, status = 200) => route.fulfill({ status, json: value });
  const handle = async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/\/+$/, "");

    if (path === "/v1/health" && request.method() === "GET") {
      return json(route, { status: "ok", service: "guardian-messaging-test" });
    }
    if (path === "/v1/rooms" && request.method() === "POST") {
      const body = request.postDataJSON();
      if (!/^[A-Za-z0-9_-]{43}$/.test(body.inviteSecret || "")) return json(route, { message: "invalid invite secret" }, 400);
      const roomId = rooms.size === 0 ? ROOM_ID : `22222222-2222-4222-8222-${String(rooms.size).padStart(12, "0")}`;
      rooms.set(roomId, body.inviteSecret);
      messages.set(roomId, []);
      return json(route, { room: { id: roomId } }, 201);
    }

    const match = /^\/v1\/rooms\/([^/]+)\/messages(?:\/batch)?$/.exec(path);
    if (!match) return json(route, { message: "not found" }, 404);
    const roomId = decodeURIComponent(match[1]);
    const secret = /^Bearer\s+([^\s]+)$/i.exec(request.headers().authorization || "")?.[1];
    if (!rooms.has(roomId) || rooms.get(roomId) !== secret) return json(route, { message: "invalid room invitation" }, 401);

    const rows = messages.get(roomId);
    if (request.method() === "GET" && !path.endsWith("/batch")) {
      getCounts.set(roomId, (getCounts.get(roomId) || 0) + 1);
      const gate = nextGetGate;
      if (gate) {
        nextGetGate = null;
        gate.signal();
        await gate.wait;
      }
      const after = Number(url.searchParams.get("after") || 0);
      const page = rows.filter(item => item.seq > after).slice(0, 100);
      await json(route, { messages: page, cursor: page.at(-1)?.seq || after, hasMore: rows.some(item => item.seq > (page.at(-1)?.seq || after)) });
      gate?.complete?.();
      return;
    }

    if (request.method() === "POST" && path.endsWith("/batch")) {
      sendAttempts++;
      const body = request.postDataJSON();
      const output = [];
      for (const item of body.messages || []) {
        let message = byClientId.get(`${roomId}:${item.clientMessageId}`);
        if (message) {
          if (message.text !== item.text || message.senderId !== item.deviceId || message.senderName !== item.displayName) {
            return json(route, { message: "duplicate id with different contents" }, 409);
          }
        } else {
          message = {
            id: `server-${rows.length + 1}`,
            clientMessageId: item.clientMessageId,
            seq: rows.length + 1,
            roomId,
            senderId: item.deviceId,
            senderName: item.displayName,
            text: item.text,
            createdAt: new Date(Date.now() + rows.length).toISOString(),
            status: "sent",
          };
          rows.push(message);
          byClientId.set(`${roomId}:${item.clientMessageId}`, message);
        }
        output.push(message);
      }
      if (dropNextSendResponse) {
        dropNextSendResponse = false;
        return route.abort("failed");
      }
      return json(route, { messages: output });
    }
    return json(route, { message: "method not allowed" }, 405);
  };

  return {
    handle,
    get messageCount() { return messages.get(ROOM_ID)?.length || 0; },
    get sendAttempts() { return sendAttempts; },
    getCountByRoom(roomId) { return getCounts.get(roomId) || 0; },
    dropNextSendResponse() { dropNextSendResponse = true; },
    seedMessage(roomId, { text, senderId = "33333333-3333-4333-8333-333333333333", senderName = "Amigo" }) {
      const rows = messages.get(roomId);
      if (!rows) throw Error("La sala de prueba no existe.");
      const message = {
        id: `seed-${rows.length + 1}`, clientMessageId: `seed-${rows.length + 1}`,
        seq: rows.length + 1, roomId, senderId, senderName, text,
        createdAt: new Date(Date.now() + rows.length).toISOString(), status: "sent",
      };
      rows.push(message);
      return message;
    },
    holdNextGet() {
      let signal, release, complete;
      const started = new Promise(resolve => { signal = resolve; });
      const wait = new Promise(resolve => { release = resolve; });
      const completed = new Promise(resolve => { complete = resolve; });
      nextGetGate = { signal, wait, complete };
      return { started, completed, release };
    },
  };
}

export async function installRoomRelay(page, relay) {
  await page.route("**/v1/**", relay.handle);
}

export async function seedRoomApiBase(page, baseUrl = ROOM_API_BASE) {
  await page.evaluate(async value => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open("guardian-v2", 3);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = database.transaction("messenger-settings", "readwrite");
      transaction.objectStore("messenger-settings").put({ id: "api-base", value });
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || Error("No se guardó la dirección del servicio de prueba."));
    });
    database.close();
  }, baseUrl);
}

export async function setSyntheticOffline(page, offline) {
  await page.evaluate(value => {
    if (value) localStorage.setItem("guardian-room-test-offline", "true");
    else localStorage.removeItem("guardian-room-test-offline");
    Object.defineProperty(navigator, "onLine", { configurable: true, value: !value });
    window.dispatchEvent(new Event(value ? "offline" : "online"));
  }, offline);
}
