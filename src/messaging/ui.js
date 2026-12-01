import { createQueuedMessage, sortMessengerMessages, STATUS_LABEL } from "./contracts.js";
import { defaultApiBase, StandardInternetTransport, validateApiBase } from "./transports.js";
import { collectSyncPages } from "./sync-pages.js";
import { installSharedRoom } from "./shared-room.js";
import {
  applyMessengerServerEvents,
  clearMessengerAccountData,
  clearMessengerSession,
  getMessengerSession,
  getMessengerSettings,
  getSyncCursor,
  listMessengerConversations,
  listMessengerMessages,
  markMessengerSent,
  pendingMessengerMessages,
  queueMessengerMessage,
  saveMessengerConversation,
  saveMessengerSession,
  saveMessengerSetting,
  saveSyncCursor,
} from "./store.js";

const $ = selector => document.querySelector(selector);
const MESSAGE_RENDER_WINDOW = 100;
const REFRESH_BASE_DELAY_MS = 5000;
const REFRESH_MAX_DELAY_MS = 60000;
const escapeHTML = value => String(value || "").replace(/[&<>"']/g, character => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character]));

export function installMessenger({ toast }) {
  const dialog = $("#messenger-dialog");
  const sharedRoom = installSharedRoom({ dialog, toast });
  let apiBase = "";
  let session = null;
  let client = null;
  let conversations = [];
  let activeConversationId = null;
  let socket = null;
  let refreshTimer = null;
  let refreshFailureCount = 0;
  let syncContinuationTimer = null;
  let refreshRunning = false;
  let authMode = "login";
  let syncRunning = false;
  let sendRunning = false;
  let sendFlushRequested = false;
  let messageRenderVersion = 0;
  let renderedMessagesConversationId = null;
  let visibleMessageLimit = MESSAGE_RENDER_WINDOW;
  let searchRevision = 0;
  const messageCache = new Map();

  const setStatus = text => { $("#messenger-service-status").textContent = text; };
  function mergeCachedMessages(messages) {
    for (const message of messages || []) {
      const cache = messageCache.get(message.conversationId);
      if (!cache || !message.id) continue;
      cache.byId.set(message.id, message);
      cache.sorted = null;
    }
  }
  async function cachedMessagesForConversation(conversationId) {
    let cache = messageCache.get(conversationId);
    if (!cache) {
      const messages = await listMessengerMessages(conversationId);
      cache = { byId: new Map(messages.map(message => [message.id, message])), sorted: messages };
      messageCache.set(conversationId, cache);
    }
    if (!cache.sorted) cache.sorted = sortMessengerMessages([...cache.byId.values()]);
    return cache.sorted;
  }
  async function handleExpiredSession(error, requestSession = session, requestClient = client) {
    if (error?.status !== 401 || !requestSession || session !== requestSession || client !== requestClient) return false;
    stopSocket();
    clearTimeout(syncContinuationTimer);
    syncContinuationTimer = null;
    stopRefresh();
    await clearMessengerSession().catch(() => {});
    session = null;
    client = null;
    messageCache.clear();
    activeConversationId = null;
    conversations = [];
    setStatus("La sesión venció. Inicia sesión otra vez. Tus mensajes guardados siguen en este teléfono.");
    renderAccount();
    return true;
  }

  const setAuthMode = mode => {
    authMode = mode;
    $("#messenger-display-row").hidden = mode !== "register";
    $("#messenger-display").required = mode === "register";
    $("#messenger-auth-submit").textContent = mode === "register" ? "Crear cuenta" : "Iniciar sesión";
    $("#messenger-login-tab").setAttribute("aria-pressed", String(mode === "login"));
    $("#messenger-register-tab").setAttribute("aria-pressed", String(mode === "register"));
  };

  async function loadLocalState() {
    const settings = await getMessengerSettings();
    apiBase = settings["api-base"] || defaultApiBase();
    $("#messenger-api-url").value = apiBase;
    session = await getMessengerSession();
    if (session && session.token && apiBase) {
      client = new StandardInternetTransport({ baseUrl: apiBase, token: session.token });
    }
    await refreshLocalConversations();
    renderAccount();
  }

  function renderAccount({ renderChat = true } = {}) {
    const signedIn = !!(session && session.user && session.token);
    if (!signedIn) {
      searchRevision++;
      $("#messenger-search-results").replaceChildren();
    }
    $("#messenger-auth-section").hidden = signedIn;
    $("#messenger-account-section").hidden = !signedIn;
    if (signedIn) {
      $("#messenger-current-user").textContent = session.user.displayName;
      $("#messenger-share-username").textContent = "@" + session.user.username;
    }
    $("#messenger-search-section").hidden = !signedIn;
    $("#messenger-chat-section").hidden = !signedIn || !activeConversationId;
    renderConversations();
    if (renderChat) renderMessages();
  }

  async function refreshLocalConversations() {
    const all = await listMessengerConversations();
    conversations = session && session.user
      ? all.filter(conversation => conversation.accountId === session.user.id)
      : [];
    if (activeConversationId && !conversations.some(item => item.id === activeConversationId)) activeConversationId = null;
  }

  function renderConversations() {
    const target = $("#messenger-conversation-list");
    target.replaceChildren();
    for (const conversation of conversations) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "messenger-conversation" + (conversation.id === activeConversationId ? " active" : "");
      button.textContent = conversation.title || conversation.partnerName || conversation.partnerUsername || "Conversación";
      button.setAttribute("aria-current", conversation.id === activeConversationId ? "true" : "false");
      button.addEventListener("click", () => openConversation(conversation.id));
      target.append(button);
    }
    if (!conversations.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "Aún no hay chats. Busca el usuario de tu amigo arriba.";
      target.append(empty);
    }
  }

  async function renderMessages({ preserveAnchor = false } = {}) {
    const target = $("#messenger-message-list");
    if (!target) return;
    const renderVersion = ++messageRenderVersion;
    const previousConversationId = renderedMessagesConversationId;
    const previousScrollTop = target.scrollTop;
    const previousScrollHeight = target.scrollHeight;
    const wasNearBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 80;
    target.replaceChildren();
    if (!activeConversationId) {
      renderedMessagesConversationId = null;
      return;
    }
    const messages = await cachedMessagesForConversation(activeConversationId);
    if (renderVersion !== messageRenderVersion || !target.isConnected) return;
    const visibleMessages = messages.slice(-visibleMessageLimit);
    if (messages.length > visibleMessageLimit) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "messenger-load-older";
      button.textContent = `Cargar ${Math.min(MESSAGE_RENDER_WINDOW, messages.length - visibleMessageLimit)} mensajes anteriores`;
      button.addEventListener("click", () => {
        visibleMessageLimit += MESSAGE_RENDER_WINDOW;
        renderMessages({ preserveAnchor: true });
      });
      target.append(button);
    }
    for (const message of visibleMessages) {
      const article = document.createElement("article");
      article.className = "messenger-message" + (session && message.senderId === session.user.id ? " own" : "");
      const body = document.createElement("p");
      body.textContent = message.text;
      const meta = document.createElement("small");
      const time = new Date(message.createdAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
      meta.textContent = time + " · " + (STATUS_LABEL[message.status] || "Pendiente en este dispositivo");
      article.append(body, meta);
      target.append(article);
    }
    if (preserveAnchor && previousConversationId === activeConversationId) {
      target.scrollTop = previousScrollTop + target.scrollHeight - previousScrollHeight;
    } else if (previousConversationId !== activeConversationId || wasNearBottom) {
      target.scrollTop = target.scrollHeight;
    } else target.scrollTop = previousScrollTop;
    renderedMessagesConversationId = activeConversationId;
  }

  async function makeClient() {
    apiBase = validateApiBase($("#messenger-api-url").value);
    await saveMessengerSetting("api-base", apiBase);
    $("#messenger-api-url").value = apiBase;
    client = new StandardInternetTransport({ baseUrl: apiBase, token: session && session.token });
    return client;
  }

  async function probeServer() {
    if (!apiBase) {
      setStatus(navigator.onLine ? "Configura el servidor para crear cuentas y conversar." : "Sin conexión; los mensajes guardados siguen en este teléfono.");
      return;
    }
    if (!navigator.onLine) {
      setStatus("Sin internet. Los mensajes nuevos quedarán pendientes.");
      return;
    }
    try {
      const transport = await makeClient();
      const health = await transport.request("/v1/health");
      setStatus(health.status === "ok" ? "Servidor disponible · internet convencional" : "Servidor no disponible");
    } catch {
      setStatus("No se pudo contactar el servidor. Los mensajes se conservan pendientes.");
    }
  }

  async function syncRemote() {
    const requestSession = session;
    const requestClient = client;
    if (!requestClient || !requestSession || syncRunning || !navigator.onLine) return false;
    syncRunning = true;
    let morePages = false;
    let markedActiveRead = false;
    try {
      const result = await collectSyncPages(
        after => requestClient.sync(after),
        await getSyncCursor(requestSession.user.id),
        5,
      );
      if (session !== requestSession || client !== requestClient) return false;
      const updatedMessages = await applyMessengerServerEvents(result.events || [], requestSession.user.id);
      mergeCachedMessages(updatedMessages);
      if (Number.isFinite(result.cursor)) await saveSyncCursor(result.cursor, requestSession.user.id);
      if (session !== requestSession || client !== requestClient) return false;
      morePages = result.hasMore;
      recordRefreshSuccess();
      if (dialog.open && navigator.onLine) setStatus("Servidor disponible · internet convencional");
      await refreshLocalConversations();
      const latestIncomingSeq = (result.events || []).reduce((latest, event) => {
        const message = event.type === "message.created" ? event.payload?.message : null;
        const serverSeq = Number(message?.serverSeq);
        return event.conversationId === activeConversationId && message?.senderId !== requestSession.user.id &&
          Number.isSafeInteger(serverSeq) ? Math.max(latest, serverSeq) : latest;
      }, 0);
      const hasMessageUpdateInActiveConversation = (result.events || []).some(event =>
        (event.type === "message.created" || event.type === "message.status") &&
        event.conversationId === activeConversationId);
      if (activeConversationId && latestIncomingSeq > 0) {
        markedActiveRead = await requestClient.markRead(activeConversationId, latestIncomingSeq).then(() => true, () => false);
      }
      if (session !== requestSession || client !== requestClient) return false;
      renderAccount({ renderChat: false });
      if (hasMessageUpdateInActiveConversation) await renderMessages();
    } catch (error) {
      if (await handleExpiredSession(error, requestSession, requestClient)) return;
      if (session !== requestSession || client !== requestClient) return false;
      recordRefreshFailure();
      if (dialog.open && navigator.onLine) {
        setStatus(error.message || "No se pudo completar la sincronización. Se intentará de nuevo.");
      }
    } finally {
      syncRunning = false;
      if (morePages && dialog.open && !document.hidden && navigator.onLine &&
          session === requestSession && client === requestClient) {
        clearTimeout(syncContinuationTimer);
        syncContinuationTimer = setTimeout(() => {
          syncContinuationTimer = null;
          syncRemote();
        }, 150);
      }
    }
    return markedActiveRead;
  }

  async function flushOutbox() {
    const requestSession = session;
    const requestClient = client;
    if (!requestClient || !requestSession || !navigator.onLine) return;
    if (sendRunning) {
      sendFlushRequested = true;
      return;
    }
    sendRunning = true;
    let sentAny = false;
    try {
      do {
        sendFlushRequested = false;
        const pending = (await pendingMessengerMessages()).filter(message => message.senderId === requestSession.user.id);
        const groups = new Map();
        for (const message of pending) {
          if (!groups.has(message.conversationId)) groups.set(message.conversationId, []);
          groups.get(message.conversationId).push(message);
        }
        let sentInPass = false;
        for (const [conversationId, messages] of groups) {
          for (let offset = 0; offset < messages.length; offset += 20) {
            const batch = messages.slice(offset, offset + 20);
            const result = await requestClient.sendBatch(conversationId, batch);
            for (const message of result.messages || []) {
              const updated = await markMessengerSent(message.clientMessageId, message);
              if (updated) mergeCachedMessages([updated]);
              sentAny = true;
              sentInPass = true;
            }
          }
        }
        if (sentInPass && session === requestSession && client === requestClient) await syncRemote();
      } while (sendFlushRequested && navigator.onLine && session === requestSession && client === requestClient);
      if (sentAny && activeConversationId && session === requestSession && client === requestClient) await renderMessages();
    } catch (error) {
      sendFlushRequested = false;
      if (!await handleExpiredSession(error, requestSession, requestClient) &&
          session === requestSession && client === requestClient) {
        recordRefreshFailure();
        setStatus("Mensajes pendientes: el servidor no confirmó su recepción.");
      }
    } finally {
      const flushAgain = sendFlushRequested && navigator.onLine && session === requestSession && client === requestClient;
      sendFlushRequested = false;
      sendRunning = false;
      if (flushAgain) queueMicrotask(() => flushOutbox());
    }
  }

  async function openConversation(id) {
    if (activeConversationId !== id) visibleMessageLimit = MESSAGE_RENDER_WINDOW;
    activeConversationId = id;
    renderAccount({ renderChat: false });
    await renderMessages();
    $("#messenger-chat-section").scrollIntoView({ block: "nearest" });
    const readDuringSync = client && navigator.onLine ? await syncRemote() : false;
    if (client && navigator.onLine && !readDuringSync) {
      const last = (await cachedMessagesForConversation(id)).at(-1);
      if (last && last.serverSeq) await client.markRead(id, last.serverSeq).catch(() => {});
    }
    renderConversations();
  }

  async function refreshRemote({ includeConversations = true } = {}) {
    const requestSession = session;
    const requestClient = client;
    if (!requestClient || !requestSession || !navigator.onLine || refreshRunning) return;
    refreshRunning = true;
    try {
      if (includeConversations) {
        const result = await requestClient.conversations();
        if (session !== requestSession || client !== requestClient) return;
        for (const conversation of result.conversations || []) {
          await saveMessengerConversation({
            ...conversation,
            accountId: requestSession.user.id,
            title: conversation.partnerName || conversation.partnerUsername || "Conversación",
            updatedAt: conversation.updatedAt || Date.now(),
          });
        }
        await refreshLocalConversations();
        renderConversations();
      }
      if (session !== requestSession || client !== requestClient) return;
      await syncRemote();
      if (session !== requestSession || client !== requestClient) return;
      await flushOutbox();
    } catch (error) {
      if (await handleExpiredSession(error, requestSession, requestClient)) return;
      if (session !== requestSession || client !== requestClient) return;
      recordRefreshFailure();
      setStatus(error.message || "No se pudo sincronizar. Los mensajes pendientes siguen en este dispositivo.");
    } finally {
      refreshRunning = false;
    }
  }

  async function authenticate(event) {
    event.preventDefault();
    if (!navigator.onLine) {
      setStatus("Sin internet. Podrás iniciar sesión o crear tu cuenta cuando vuelvas a conectarte.");
      return;
    }
    try {
      const transport = await makeClient();
      const username = $("#messenger-username").value.trim();
      const password = $("#messenger-password").value;
      const result = authMode === "register"
        ? await transport.register({ username, displayName: $("#messenger-display").value.trim(), password })
        : await transport.login({ username, password });
      session = { token: result.token, user: result.user, savedAt: Date.now() };
      client = new StandardInternetTransport({ baseUrl: apiBase, token: session.token });
      await saveMessengerSession(session);
      $("#messenger-password").value = "";
      await refreshRemote();
      startSocket();
      renderAccount();
      startRefresh();
      setStatus("Sesión iniciada · listo para chatear.");
      toast("Sesión iniciada. El historial se sincroniza con el servidor.");
    } catch (error) {
      setStatus(error.message || "No se pudo iniciar sesión.");
    }
  }

  async function searchUsers(event) {
    event.preventDefault();
    const revision = ++searchRevision;
    const requestSession = session;
    const requestClient = client;
    const query = $("#messenger-search-input").value.trim().replace(/^@/, "");
    const target = $("#messenger-search-results");
    target.replaceChildren();
    if (!query || !requestClient || !requestSession) return;
    if (!navigator.onLine) {
      setStatus("Sin internet: tus chats guardados siguen disponibles; para buscar amigos, reconéctate.");
      return;
    }
    try {
      const result = await requestClient.searchUsers(query);
      if (revision !== searchRevision || session !== requestSession || client !== requestClient) return;
      for (const user of result.users || []) {
        if (user.id === session.user.id) continue;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "messenger-user-result";
        button.textContent = "Iniciar chat con " + user.displayName + " · @" + user.username;
        button.addEventListener("click", async () => {
          if (session !== requestSession || client !== requestClient) return;
          try {
            const response = await requestClient.createConversation(user.username);
            if (session !== requestSession || client !== requestClient) return;
            const conversation = {
              ...response.conversation,
              accountId: session.user.id,
              title: user.displayName || user.username,
              partnerName: user.displayName,
              partnerUsername: user.username,
              updatedAt: Date.now(),
            };
            await saveMessengerConversation(conversation);
            await refreshLocalConversations();
            target.replaceChildren();
            await openConversation(conversation.id);
            await refreshRemote();
          } catch (error) {
            if (await handleExpiredSession(error, requestSession, requestClient)) return;
            if (session !== requestSession || client !== requestClient) return;
            setStatus(error.message || "No se pudo abrir la conversación.");
          }
        });
        target.append(button);
      }
      if (!(result.users || []).length) target.textContent = "No encontramos ese identificador.";
    } catch (error) {
      if (await handleExpiredSession(error, requestSession, requestClient)) return;
      if (session !== requestSession || client !== requestClient) return;
      setStatus(error.message || "No se pudo buscar.");
    }
  }

  async function copyOwnUsername() {
    const username = session?.user?.username;
    if (!username) return;
    const shareText = "@" + username;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard API is unavailable");
      await navigator.clipboard.writeText(shareText);
      setStatus("Usuario copiado. Envíalo a tu amigo para que te encuentre.");
    } catch {
      setStatus("Copia tu usuario para compartirlo: " + shareText);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const text = $("#messenger-compose-input").value.trim();
    if (!text || !session || !activeConversationId) return;
    try {
      const message = createQueuedMessage({
        conversationId: activeConversationId,
        senderId: session.user.id,
        text,
      });
      await queueMessengerMessage(message);
      mergeCachedMessages([message]);
      $("#messenger-compose-input").value = "";
      await renderMessages();
      if (!navigator.onLine) {
        setStatus("Pendiente en este dispositivo. Se intentará al volver internet.");
        return;
      }
      await flushOutbox();
    } catch (error) {
      setStatus(error.message || "No se pudo guardar el mensaje en este teléfono.");
    }
  }

  function startSocket() {
    if (!client || socket || !session) return;
    try {
      socket = client.openSocket(signal => {
        if (signal.type === "sync") syncRemote();
      });
      if (socket) {
        socket.addEventListener("close", () => { socket = null; });
        socket.addEventListener("error", () => { socket = null; });
      }
    } catch { socket = null; }
  }

  function stopSocket() {
    if (socket) socket.close();
    socket = null;
  }

  function stopRefresh() {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }

  function recordRefreshSuccess() {
    refreshFailureCount = 0;
    if (dialog.open) startRefresh();
  }

  function recordRefreshFailure() {
    refreshFailureCount = Math.min(refreshFailureCount + 1, 4);
    if (dialog.open) startRefresh();
  }

  function startRefresh() {
    stopRefresh();
    if (!dialog.open || document.hidden || !navigator.onLine || !session) return;
    const delay = Math.min(REFRESH_BASE_DELAY_MS * (2 ** refreshFailureCount), REFRESH_MAX_DELAY_MS);
    refreshTimer = setInterval(() => {
      if (dialog.open && !document.hidden) refreshRemote({ includeConversations: false });
    }, delay);
  }

  $("#messenger-button").addEventListener("click", async () => {
    try {
      if (!session) await loadLocalState();
      dialog.showModal();
      await sharedRoom.open();
      if (session && apiBase) {
        if (navigator.onLine) {
          await makeClient();
          await refreshRemote();
          startSocket();
        } else setStatus("Sin internet. Los mensajes nuevos quedarán pendientes en este teléfono.");
      } else await probeServer();
      startRefresh();
    } catch (error) {
      setStatus(error.message || "No se pudo abrir Mensajes.");
      dialog.showModal();
    }
  });

  $("#messenger-auth-form").addEventListener("submit", authenticate);
  $("#messenger-login-tab").addEventListener("click", () => setAuthMode("login"));
  $("#messenger-register-tab").addEventListener("click", () => setAuthMode("register"));
  $("#messenger-server-form").addEventListener("submit", async event => {
    event.preventDefault();
    try {
      await makeClient();
      await probeServer();
      if (session) {
        client.setToken(session.token);
        await refreshRemote();
        startSocket();
      }
    } catch (error) { setStatus(error.message || "Dirección del servidor no válida."); }
  });
  $("#messenger-search-form").addEventListener("submit", searchUsers);
  $("#messenger-search-input").addEventListener("input", () => {
    searchRevision++;
    $("#messenger-search-results").replaceChildren();
  });
  $("#messenger-copy-username").addEventListener("click", copyOwnUsername);
  $("#messenger-compose-form").addEventListener("submit", sendMessage);
  $("#messenger-logout").addEventListener("click", async () => {
    stopSocket();
    stopRefresh();
    clearTimeout(syncContinuationTimer);
    syncContinuationTimer = null;
    await clearMessengerSession();
    session = null;
    client = null;
    messageCache.clear();
    activeConversationId = null;
    renderAccount();
    setStatus("Sesión cerrada. Los mensajes locales siguen guardados en este dispositivo.");
  });
  $("#messenger-delete-account").addEventListener("click", () => $("#messenger-delete-dialog").showModal());
  $("#messenger-delete-cancel").addEventListener("click", () => $("#messenger-delete-dialog").close());
  $("#messenger-delete-cancel-action").addEventListener("click", () => $("#messenger-delete-dialog").close());
  $("#messenger-delete-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!client || !session) return;
    const button = $("#messenger-delete-submit");
    const accountId = session.user.id;
    button.disabled = true;
    try {
      await client.deleteAccount($("#messenger-delete-password").value);
      stopSocket();
      clearTimeout(syncContinuationTimer);
      syncContinuationTimer = null;
      stopRefresh();
      session = null;
      client = null;
      messageCache.clear();
      activeConversationId = null;
      conversations = [];
      let localCleanupSucceeded = true;
      try { await clearMessengerAccountData(accountId); }
      catch {
        localCleanupSucceeded = false;
        await clearMessengerSession().catch(() => {});
      }
      $("#messenger-delete-password").value = "";
      $("#messenger-delete-dialog").close();
      renderAccount();
      const message = localCleanupSucceeded
        ? "Cuenta eliminada. El servidor y este teléfono borraron los datos de Mensajes."
        : "Cuenta eliminada del servidor. Algunos mensajes locales pueden seguir visibles en este teléfono.";
      setStatus(message);
      toast(message);
    } catch (error) {
      setStatus(error.message || "No se pudo eliminar la cuenta. Comprueba la contraseña y la conexión.");
    } finally {
      button.disabled = false;
    }
  });
  $("#messenger-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    stopRefresh();
    clearTimeout(syncContinuationTimer);
    syncContinuationTimer = null;
    stopSocket();
  });
  addEventListener("online", () => {
    if (dialog.open) {
      refreshFailureCount = 0;
      probeServer();
      refreshRemote();
      startRefresh();
    }
  });
  addEventListener("offline", () => {
    if (dialog.open) {
      stopRefresh();
      setStatus("Sin internet. Los mensajes nuevos quedarán pendientes.");
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!dialog.open) return;
    if (document.hidden) {
      stopRefresh();
    } else if (navigator.onLine && session) {
      refreshFailureCount = 0;
      refreshRemote({ includeConversations: false });
      startRefresh();
    }
  });
  setAuthMode("login");
}
