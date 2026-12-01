import { defaultApiBase, StandardInternetTransport, validateApiBase } from "./transports.js";
import {
  getMessengerSettings,
  getSharedRoom,
  listSharedRoomMessages,
  saveSharedRoom,
  saveSharedRoomMessages,
  clearSharedRoom,
} from "./store.js";

const $ = selector => document.querySelector(selector);
const ROOM_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROOM_SECRET_RE = /^[A-Za-z0-9_-]{43}$/;
const REFRESH_MS = 5000;

function normalizeName(value) {
  return String(value || "").normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 32);
}

function makeSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function parseInvite(value) {
  let input = String(value || "").trim();
  if (!input) throw new Error("Pega el enlace que te compartieron.");
  if (/^https?:\/\//i.test(input)) {
    try { input = new URL(input).hash; }
    catch { throw new Error("Ese enlace no parece válido."); }
  }
  input = input.replace(/^#/, "");
  if (input.startsWith("sala=")) input = new URLSearchParams(input).get("sala") || "";
  const [roomId, secret, ...extra] = input.split(".");
  if (extra.length || !ROOM_ID_RE.test(roomId || "") || !ROOM_SECRET_RE.test(secret || "")) {
    throw new Error("El enlace de Guardián no es válido. Pide a tu amigo que lo copie de nuevo.");
  }
  return { roomId, secret };
}

function inviteUrl(room) {
  const url = new URL(location.href);
  url.hash = "sala=" + encodeURIComponent(`${room.roomId}.${room.secret}`);
  return url.href;
}

function timestamp(value) {
  return typeof value === "number" ? value : Date.parse(value || "") || 0;
}

export function installSharedRoom({ dialog, toast }) {
  let room = null;
  let messages = [];
  let refreshTimer = null;
  let syncRunning = false;
  let sendRunning = false;
  let pendingInvite = "";

  const setStatus = value => {
    $("#messenger-room-status").textContent = value;
    $("#messenger-room-status-active").textContent = value;
  };

  async function makeTransport(token = "") {
    const settings = await getMessengerSettings();
    const configured = settings["api-base"] || $("#messenger-api-url")?.value || defaultApiBase();
    if (!configured) throw new Error("Conecta el servidor seguro para crear o abrir una sala.");
    return new StandardInternetTransport({ baseUrl: validateApiBase(configured), token });
  }

  async function refreshLocalMessages() {
    messages = room ? await listSharedRoomMessages(room.roomId) : [];
    renderMessages();
  }

  function render() {
    const hasRoom = !!room;
    $("#messenger-room-start").hidden = hasRoom;
    $("#messenger-room-active").hidden = !hasRoom;
    if (!hasRoom) return;
    $("#messenger-room-title").textContent = `Sala compartida · ${room.nickname}`;
    $("#messenger-room-nickname-active").textContent = room.nickname;
    $("#messenger-room-invite-link").value = inviteUrl(room);
    renderMessages();
  }

  function renderMessages() {
    const target = $("#messenger-room-messages");
    if (!target) return;
    target.replaceChildren();
    const sorted = [...messages].sort((a, b) => timestamp(a.createdAt) - timestamp(b.createdAt) || Number(a.seq || 0) - Number(b.seq || 0));
    for (const message of sorted.slice(-200)) {
      const article = document.createElement("article");
      article.className = "messenger-message" + (room && message.senderId === room.deviceId ? " own" : "");
      const body = document.createElement("p");
      body.textContent = message.text;
      const meta = document.createElement("small");
      const time = new Date(timestamp(message.createdAt) || Date.now()).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
      meta.textContent = `${message.senderName || "Invitado"} · ${time} · ${message.status === "pending" ? "Pendiente en este dispositivo" : "Enviado al servidor"}`;
      article.append(body, meta);
      target.append(article);
    }
    target.scrollTop = target.scrollHeight;
  }

  function normalizeRemote(item, targetRoom = room, existingMessages = messages) {
    const prior = existingMessages.find(message => message.clientMessageId === item.clientMessageId);
    return {
      roomId: targetRoom.roomId,
      clientMessageId: item.clientMessageId,
      serverId: item.id,
      seq: item.seq,
      senderId: item.senderId,
      senderName: item.senderName,
      text: item.text,
      createdAt: timestamp(prior?.createdAt) || timestamp(item.createdAt) || Date.now(),
      status: "sent",
    };
  }

  async function sync() {
    if (!room || !navigator.onLine || syncRunning) return false;
    const requestRoom = room;
    syncRunning = true;
    try {
      const api = await makeTransport(requestRoom.secret);
      let pages = 0;
      let hasMore = true;
      let latestMessages = [];
      while (hasMore && pages < 5) {
        const result = await api.request(`/v1/rooms/${encodeURIComponent(requestRoom.roomId)}/messages?after=${encodeURIComponent(String(requestRoom.cursor || 0))}`);
        if (room !== requestRoom) return false;
        const nextCursor = Number(result.cursor || 0);
        if (nextCursor > Number(requestRoom.cursor || 0)) {
          requestRoom.cursor = nextCursor;
          await saveSharedRoom(requestRoom);
          if (room !== requestRoom) return false;
        }
        latestMessages.push(...(result.messages || []).map(item => normalizeRemote(item, requestRoom)));
        hasMore = !!result.hasMore;
        pages += 1;
      }
      if (latestMessages.length) {
        if (room !== requestRoom) return false;
        await saveSharedRoomMessages(latestMessages);
        if (room !== requestRoom) return false;
        await refreshLocalMessages();
      }
      if (room !== requestRoom) return false;
      setStatus(hasMore
        ? "Sala conectada · cargando mensajes anteriores en segundo plano."
        : "Sala conectada · los cambios se sincronizan mientras la app está abierta.");
      return true;
    } catch (error) {
      if (room !== requestRoom) return false;
      setStatus(error.message || "No se pudo sincronizar. Los mensajes locales se conservan.");
      return false;
    } finally {
      syncRunning = false;
    }
  }

  async function flushPending() {
    if (!room || !navigator.onLine || sendRunning) return;
    const requestRoom = room;
    sendRunning = true;
    try {
      const pending = (await listSharedRoomMessages(requestRoom.roomId)).filter(message => message.status === "pending");
      if (room !== requestRoom) return;
      if (!pending.length) return;
      const api = await makeTransport(requestRoom.secret);
      for (let offset = 0; offset < pending.length; offset += 20) {
        if (room !== requestRoom) return;
        const batch = pending.slice(offset, offset + 20);
        const result = await api.request(`/v1/rooms/${encodeURIComponent(requestRoom.roomId)}/messages/batch`, {
          method: "POST",
          body: JSON.stringify({ messages: batch.map(message => ({
            clientMessageId: message.clientMessageId,
            deviceId: message.senderId,
            displayName: message.senderName,
            text: message.text,
          })) }),
        });
        if (room !== requestRoom) return;
        await saveSharedRoomMessages((result.messages || []).map(item => normalizeRemote(item, requestRoom)));
      }
      if (room !== requestRoom) return;
      await refreshLocalMessages();
      await sync();
    } catch (error) {
      if (room !== requestRoom) return;
      setStatus(error.message || "No se pudo enviar. El mensaje sigue pendiente en este dispositivo.");
    } finally {
      sendRunning = false;
    }
  }

  function stopRefresh() {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }

  function startRefresh() {
    stopRefresh();
    if (!room || !dialog.open || document.hidden || !navigator.onLine) return;
    refreshTimer = setInterval(() => {
      if (dialog.open && !document.hidden && navigator.onLine) {
        sync();
        flushPending();
      }
    }, REFRESH_MS);
  }

  async function open() {
    room = await getSharedRoom();
    await refreshLocalMessages();
    if (pendingInvite) $("#messenger-room-invite").value = pendingInvite;
    render();
    if (room) {
      if (navigator.onLine) {
        await sync();
        await flushPending();
        startRefresh();
      } else setStatus("Sin internet. Los mensajes nuevos quedarán pendientes en este dispositivo.");
    } else if (pendingInvite) {
      $("#messenger-room-invite").value = pendingInvite;
      setStatus("Abre la invitación y elige el usuario visible que usarás en la sala.");
    } else setStatus("Crea una sala y comparte la invitación. No necesitas una cuenta ni contraseña.");
  }

  $("#messenger-room-create-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("#messenger-room-create");
    button.disabled = true;
    try {
      const nickname = normalizeName($("#messenger-room-create-name").value) || "Yo";
      const secret = makeSecret();
      const api = await makeTransport();
      const result = await api.request("/v1/rooms", { method: "POST", body: JSON.stringify({ inviteSecret: secret }) });
      room = { roomId: result.room.id, secret, nickname, deviceId: crypto.randomUUID(), cursor: 0 };
      await saveSharedRoom(room);
      messages = [];
      render();
      setStatus("Sala creada. Copia y comparte el enlace para que los demás puedan entrar.");
      await sync();
      startRefresh();
    } catch (error) {
      setStatus(error.message || "No se pudo crear la sala.");
    } finally { button.disabled = false; }
  });

  $("#messenger-room-join-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("#messenger-room-join");
    button.disabled = true;
    try {
      const invite = parseInvite($("#messenger-room-invite").value);
      const nickname = normalizeName($("#messenger-room-join-name").value) || "Amigo";
      const api = await makeTransport(invite.secret);
      const result = await api.request(`/v1/rooms/${encodeURIComponent(invite.roomId)}/messages?after=0`);
      room = { roomId: invite.roomId, secret: invite.secret, nickname, deviceId: crypto.randomUUID(), cursor: Number(result.cursor || 0) };
      await saveSharedRoom(room);
      await saveSharedRoomMessages((result.messages || []).map(normalizeRemote));
      await refreshLocalMessages();
      pendingInvite = "";
      history.replaceState(null, "", location.pathname + location.search);
      render();
      setStatus("Entraste a la sala. Escribe y la otra persona verá el mensaje al sincronizar.");
      startRefresh();
    } catch (error) {
      setStatus(error.message || "No se pudo abrir la sala.");
    } finally { button.disabled = false; }
  });

  $("#messenger-room-send-form").addEventListener("submit", async event => {
    event.preventDefault();
    const text = $("#messenger-room-input").value.trim();
    if (!room || !text) return;
    const message = {
      roomId: room.roomId,
      clientMessageId: crypto.randomUUID(),
      senderId: room.deviceId,
      senderName: room.nickname,
      text,
      createdAt: Date.now(),
      status: "pending",
    };
    try {
      await saveSharedRoomMessages([message]);
      $("#messenger-room-input").value = "";
      await refreshLocalMessages();
      if (!navigator.onLine) {
        setStatus("Pendiente en este dispositivo. Se enviará cuando vuelva internet.");
        return;
      }
      await flushPending();
    } catch (error) {
      setStatus(error.message || "No se pudo guardar el mensaje en este dispositivo.");
    }
  });

  $("#messenger-room-copy").addEventListener("click", async () => {
    if (!room) return;
    const link = inviteUrl(room);
    $("#messenger-room-invite-link").value = link;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Chat de Guardián", text: "Únete a mi sala de mensajes de Guardián.", url: link });
        setStatus("Invitación compartida.");
        return;
      } catch (error) {
        if (error?.name === "AbortError") {
          setStatus("No se compartió el enlace.");
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Enlace copiado. Envíalo solo a quienes quieras invitar.");
    } catch { setStatus("Copia el enlace del cuadro para compartirlo."); }
  });

  $("#messenger-room-leave").addEventListener("click", async () => {
    stopRefresh();
    await clearSharedRoom();
    room = null;
    messages = [];
    render();
    setStatus("Saliste en este dispositivo. Los demás conservan la sala y sus mensajes.");
  });

  dialog.addEventListener("close", stopRefresh);
  addEventListener("online", () => { if (dialog.open && room) { sync(); flushPending(); startRefresh(); } });
  addEventListener("offline", () => { if (dialog.open && room) { stopRefresh(); setStatus("Sin internet. Los mensajes nuevos quedarán pendientes en este dispositivo."); } });
  document.addEventListener("visibilitychange", () => { if (!dialog.open || !room) return; if (document.hidden) stopRefresh(); else if (navigator.onLine) { sync(); flushPending(); startRefresh(); } });

  const openInviteFromHash = async () => {
    if (!location.hash.replace(/^#/, "").startsWith("sala=")) return false;
    pendingInvite = location.href;
    $("#messenger-room-invite").value = pendingInvite;
    if (!dialog.open) dialog.showModal();
    await open();
    return true;
  };
  addEventListener("hashchange", () => {
    openInviteFromHash().catch(error => setStatus(error.message || "No se pudo abrir la invitación."));
  });
  if (location.hash.replace(/^#/, "").startsWith("sala=")) {
    setTimeout(() => openInviteFromHash().catch(error => setStatus(error.message || "No se pudo abrir la invitación.")), 0);
  } else {
    open().catch(error => setStatus(error.message || "No se pudo cargar la sala guardada."));
  }

  return { open };
}
