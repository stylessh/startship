/**
 * Network-boundary mocks for canvas frames.
 *
 * The real app talks to the platform only through `fetch("/api/…")` and the
 * `/api/live` WebSocket, so a frame renders genuine pages by swapping those
 * two globals before the app boots. Nothing in the app knows it is mocked.
 */
import type { LiveSubscription } from "../../services/live";

export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Return this from a handler to keep the request pending forever (loading states). */
export const NEVER = Symbol("never");

export class MockResponse {
  constructor(
    public status: number,
    public body?: unknown,
    public delay = 0,
  ) {}
}
/** Respond with a non-2xx status, e.g. `fail(500, "Build agent offline")`. */
export const fail = (status: number, error = "Request failed") =>
  new MockResponse(status, { error });
/** Respond after `ms` milliseconds. */
export const delayed = (ms: number, body: unknown) =>
  new MockResponse(200, body, ms);

export interface RequestContext {
  method: Method;
  /** Path without the `/api/` prefix or query string. */
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}
export type HandlerResult =
  unknown | MockResponse | typeof NEVER | Promise<unknown>;
export type Handler = (ctx: RequestContext) => HandlerResult;

/**
 * Live handlers answer a WebSocket subscription. Return the snapshot `data`,
 * `NEVER` to stay silent, or `{ error }` to emit a live error.
 */
export type LiveHandler = (
  spec: LiveSubscription,
) => unknown | typeof NEVER | { error: string };

interface Route {
  method: Method | "*";
  pattern: RegExp;
  keys: string[];
  handler: Handler;
}

function compile(path: string) {
  const keys: string[] = [];
  const source = path
    .replace(/^\/+/, "")
    .split("/")
    .map((part) => {
      if (part === "*") return ".*";
      if (part.startsWith(":")) {
        keys.push(part.slice(1).replace(/\?$/, ""));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { pattern: new RegExp(`^${source}$`), keys };
}

export class MockServer {
  private routes: Route[] = [];
  private live = new Map<string, LiveHandler>();
  readonly misses = new Set<string>();
  version = { version: "0.24.0", commit: "canvas" };
  /** Socket status override; "disconnected" never sends `ready`. */
  socket: "connected" | "disconnected" = "connected";

  /**
   * Register a handler. Later registrations win, so a frame's `setup`
   * overrides the base world. Paths look like `projects/:id/environments`;
   * the query string is matched separately through `ctx.query`.
   */
  on(method: Method | "*", path: string, handler: Handler): this;
  on(method: Method | "*", path: string, value: unknown): this;
  on(method: Method | "*", path: string, handler: unknown) {
    const { pattern, keys } = compile(path);
    this.routes.unshift({
      method,
      pattern,
      keys,
      handler:
        typeof handler === "function" ? (handler as Handler) : () => handler,
    });
    return this;
  }
  get(path: string, handler: Handler): this;
  get(path: string, value: unknown): this;
  get(path: string, handler: unknown) {
    return this.on("GET", path, handler);
  }
  /** Answer a live topic. Later registrations win. */
  onLive(topic: LiveSubscription["topic"], handler: LiveHandler): this;
  onLive(topic: LiveSubscription["topic"], value: unknown): this;
  onLive(topic: LiveSubscription["topic"], handler: unknown) {
    this.live.set(
      topic,
      typeof handler === "function" ? (handler as LiveHandler) : () => handler,
    );
    return this;
  }

  /** The live handler currently registered for a topic, to chain onto it. */
  liveHandler(topic: LiveSubscription["topic"]) {
    return this.live.get(topic);
  }

  resolve(method: Method, rawPath: string, body: unknown) {
    const [path, search = ""] = rawPath.split("?");
    for (const route of this.routes) {
      if (route.method !== "*" && route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(
        route.keys.map((key, i) => [key, decodeURIComponent(match[i + 1])]),
      );
      return route.handler({
        method,
        path,
        params,
        query: new URLSearchParams(search),
        body,
      });
    }
    this.misses.add(`${method} ${rawPath}`);
    console.warn(`[canvas] unmocked request: ${method} /api/${rawPath}`);
    return method === "GET"
      ? fail(404, `Not mocked in canvas: ${rawPath}`)
      : new MockResponse(204);
  }
  liveFor(spec: LiveSubscription) {
    return this.live.get(spec.topic)?.(spec) ?? NEVER;
  }
}

/* ------------------------------------------------------------------------ */
/* Idle tracking: frames flag `data-canvas-ready` once the network settles,  */
/* so screenshot tooling knows when a frame is safe to capture.            */

let inflight = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
function settle() {
  clearTimeout(idleTimer);
  if (inflight > 0) {
    delete document.documentElement.dataset.canvasReady;
    return;
  }
  idleTimer = setTimeout(() => {
    document.documentElement.dataset.canvasReady = "true";
    window.parent?.postMessage({ type: "canvas-frame-ready" }, "*");
  }, 350);
}

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body ?? null), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export function installMocks(server: MockServer) {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(
      typeof input === "string" || input instanceof URL ? input : input.url,
      window.location.href,
    );
    if (!url.pathname.startsWith("/api/")) return realFetch(input, init);
    const method = (init?.method || "GET").toUpperCase() as Method;
    let body: unknown = init?.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        /* keep raw */
      }
    }
    const path = url.pathname.slice("/api/".length) + url.search;
    const result = await server.resolve(method, path, body);
    if (result === NEVER) {
      // Pending requests do not count toward idleness: a loading state is
      // a finished frame.
      return new Promise<Response>((_, reject) =>
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        ),
      );
    }
    inflight++;
    settle();
    try {
      if (result instanceof MockResponse) {
        if (result.delay)
          await new Promise((done) => setTimeout(done, result.delay));
        return json(result.status, result.body);
      }
      return json(result === undefined ? 204 : 200, result);
    } finally {
      inflight--;
      settle();
    }
  };
  window.WebSocket = createMockSocket(server) as unknown as typeof WebSocket;
  settle();
}

function createMockSocket(server: MockServer) {
  return class MockSocket extends EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    readyState = 0;
    url: string;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onclose: ((event: CloseEvent) => void) | null = null;
    onopen: ((event: Event) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;
    constructor(url: string | URL) {
      super();
      this.url = String(url);
      if (!this.url.includes("/api/live")) return; // terminals etc. stay closed
      if (server.socket === "disconnected") return;
      setTimeout(() => {
        this.readyState = 1;
        this.onopen?.(new Event("open"));
        this.emit({ type: "ready", ...server.version });
      });
    }
    private emit(message: object) {
      const event = new MessageEvent("message", {
        data: JSON.stringify(message),
      });
      this.onmessage?.(event);
      this.dispatchEvent(event);
    }
    send(raw: string) {
      const message = JSON.parse(raw);
      if (message.type !== "subscribe") return;
      const { type: _type, id, ...spec } = message;
      const data = server.liveFor(spec as LiveSubscription);
      if (data === NEVER) return;
      setTimeout(() => {
        if (
          data &&
          typeof data === "object" &&
          "error" in data &&
          Object.keys(data).length === 1
        )
          this.emit({ type: "error", id, topic: spec.topic, ...data });
        else this.emit({ type: "snapshot", id, topic: spec.topic, data });
      });
    }
    close() {
      this.readyState = 3;
    }
  };
}
