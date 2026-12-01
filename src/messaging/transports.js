export class NetworkUnavailableError extends Error {
  constructor(message = "No se pudo contactar al servidor. Los mensajes pendientes siguen guardados en este dispositivo.") {
    super(message);
    this.name = "NetworkUnavailableError";
  }
}

export class OperatorAuthorizationRequired extends Error {
  constructor() {
    super("El operador todavía no ha habilitado una integración patrocinada para Guardián.");
    this.name = "OperatorAuthorizationRequired";
  }
}

const DEFAULT_WORKER_API_ORIGIN = "https://rough-resonance-17b6.yilberel.workers.dev";

export function defaultApiBase(pageLocation = globalThis.location) {
  if (!pageLocation) return "";
  const hostname = String(pageLocation.hostname || "").toLowerCase();
  if (["localhost", "127.0.0.1", "::1"].includes(hostname)) return "";
  return hostname === new URL(DEFAULT_WORKER_API_ORIGIN).hostname
    ? pageLocation.origin
    : DEFAULT_WORKER_API_ORIGIN;
}

export function validateApiBase(value, pageLocation = globalThis.location) {
  let url;
  try { url = new URL(String(value || "").trim()); }
  catch { throw new TypeError("Escribe la dirección HTTPS del servidor de mensajes."); }
  if (url.username || url.password || url.search || url.hash) throw new TypeError("La dirección no puede contener credenciales ni parámetros.");
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new TypeError("El servidor debe usar HTTPS.");
  if (pageLocation && pageLocation.protocol === "https:" && url.protocol !== "https:" && !local) throw new TypeError("Safari requiere HTTPS para conectarse de forma segura.");
  return url.href.replace(/\/+$/, "");
}

export class StandardInternetTransport {
  constructor({ baseUrl, token = "", fetchImpl = globalThis.fetch, WebSocketImpl = globalThis.WebSocket, supportsWebSocket = false }) {
    this.baseUrl = validateApiBase(baseUrl);
    this.token = token;
    this.fetchImpl = fetchImpl.bind(globalThis);
    this.WebSocketImpl = WebSocketImpl;
    this.supportsWebSocket = supportsWebSocket;
  }

  setToken(token) { this.token = token || ""; }

  async request(path, options = {}) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) throw new NetworkUnavailableError();
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    if (options.body !== undefined) headers.set("Content-Type", "application/json");
    if (this.token) headers.set("Authorization", "Bearer " + this.token);
    let response;
    try {
      response = await this.fetchImpl(this.baseUrl + path, { ...options, headers });
    } catch (error) {
      const unavailable = new NetworkUnavailableError();
      unavailable.cause = error;
      throw unavailable;
    }
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(body.message || "El servidor rechazó la solicitud.");
      error.status = response.status;
      throw error;
    }
    return body;
  }

  register({ username, displayName, password }) {
    return this.request("/v1/auth/register", { method: "POST", body: JSON.stringify({ username, displayName, password }) });
  }

  login({ username, password }) {
    return this.request("/v1/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
  }

  deleteAccount(password) {
    return this.request("/v1/account", { method: "DELETE", body: JSON.stringify({ password }) });
  }

  searchUsers(query) {
    return this.request("/v1/users?query=" + encodeURIComponent(query));
  }

  conversations() { return this.request("/v1/conversations"); }

  createConversation(username) {
    return this.request("/v1/conversations", { method: "POST", body: JSON.stringify({ username }) });
  }

  sync(after) {
    return this.request("/v1/sync?after=" + encodeURIComponent(String(after || 0)));
  }

  markRead(conversationId, throughSeq) {
    return this.request("/v1/conversations/" + encodeURIComponent(conversationId) + "/read", {
      method: "POST", body: JSON.stringify({ throughSeq }),
    });
  }

  sendBatch(conversationId, messages) {
    return this.request("/v1/conversations/" + encodeURIComponent(conversationId) + "/messages/batch", {
      method: "POST",
      headers: { "Idempotency-Key": messages.map(message => message.clientMessageId).join(",") },
      body: JSON.stringify({ messages: messages.map(message => ({ clientMessageId: message.clientMessageId, text: message.text })) }),
    });
  }

  openSocket(onSignal) {
    if (!this.supportsWebSocket || !this.token || !this.WebSocketImpl) return null;
    const url = new URL(this.baseUrl);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.pathname = url.pathname.replace(/\/+$/, "") + "/v1/socket";
    url.search = "";
    url.hash = "";
    const socket = new this.WebSocketImpl(url.href, ["guardian.v1", "bearer." + this.token]);
    socket.addEventListener("message", event => {
      try { onSignal(JSON.parse(event.data)); } catch {}
    });
    return socket;
  }
}

export class SponsoredDataTransport {
  constructor({ operator, authorizedAdapter = null } = {}) {
    this.operator = operator || "pendiente";
    this.authorizedAdapter = authorizedAdapter;
    this.mode = "sponsored";
  }

  availability() {
    return this.authorizedAdapter
      ? { available: true, verified: true, operator: this.operator }
      : { available: false, verified: false, operator: this.operator, reason: "Acuerdo e integración oficial pendientes." };
  }

  sendBatch(conversationId, messages) {
    if (!this.authorizedAdapter || typeof this.authorizedAdapter.sendBatch !== "function") {
      throw new OperatorAuthorizationRequired();
    }
    return this.authorizedAdapter.sendBatch(conversationId, messages);
  }
}

export class MockSponsoredTransport {
  constructor({ exchange, routeAvailable = true } = {}) {
    this.exchange = exchange;
    this.routeAvailable = routeAvailable;
    this.mode = "simulated";
    this.isSimulation = true;
  }

  async sendBatch(conversationId, messages) {
    if (!this.routeAvailable || typeof this.exchange !== "function") {
      throw new NetworkUnavailableError("Simulación local: ruta de prueba no disponible; no se usó una red de operador.");
    }
    return this.exchange(conversationId, messages);
  }
}
