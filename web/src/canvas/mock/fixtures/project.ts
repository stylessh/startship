/**
 * Project-page fixtures: everything the project sections (logs, containers,
 * pipeline, environment, traffic, requests, uptime, cron, activity…) read so
 * each page renders populated for the Next.js "storefront" project.
 *
 * All data is deterministic: time series derive from `NOW` and a seeded hash,
 * never from `Date.now()` or `Math.random()`.
 */
import type {
  ActivityEntry,
  CapturedRequest,
  CapturedRequestSummary,
  CronJob,
  CronRun,
  CronSnapshot,
  EligibleDomain,
  Pipeline,
  PipelineTemplate,
  RequestsSnapshot,
  Traffic,
  TrafficBucket,
} from "../../../services/types";
import type { UptimeSummary } from "../../../components/UptimeSummary";
import type { LiveSubscription } from "../../../services/live";
import { NOW, ago, buildLog, ids, type World } from "../world";

/* ------------------------------------------------------------------------ */
/* Deterministic helpers                                                    */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MiB = 1024 * 1024;
const iso = (ms: number) => new Date(ms).toISOString();
/** Stable pseudo-random value in [0, 1) for any number. */
function noise(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
const round = (n: number, digits = 1) => Number(n.toFixed(digits));
/** Pick from a list using a stable seed. */
const pick = <T>(list: readonly T[], seed: number) =>
  list[Math.floor(noise(seed) * list.length) % list.length];

/** Storefront load curve: quiet overnight, busiest in the US afternoon. */
function load(ms: number) {
  const hour = (ms / HOUR) % 24;
  return 0.62 + 0.38 * Math.cos((2 * Math.PI * (hour - 19)) / 24);
}
/** Production requests per second at a moment in time. */
const rps = (ms: number) => 6.2 * load(ms);
/** Average router → response latency in ms. */
const latency = (ms: number, seed: number) =>
  58 + 26 * load(ms) + noise(seed) * 22 + (noise(seed * 7) > 0.96 ? 140 : 0);

/* ------------------------------------------------------------------------ */
/* Static catalog                                                           */

const nodeCommands = ["npm ci", "npm run build"];
function template(
  id: string,
  name: string,
  icon: string,
  category: string,
  description: string,
  image: string,
  command: string,
): PipelineTemplate {
  const pipeline: Pipeline = {
    build: { image },
    test: { expect_exit_code: 0 },
    deploy: { command, port: 8080 },
  };
  if (id === "dockerfile") pipeline.build.dockerfile = "Dockerfile";
  if (id === "static") pipeline.deploy.static = true;
  if (["node", "nextjs", "vite", "astro", "nuxt", "sveltekit"].includes(id)) {
    pipeline.build.commands = nodeCommands;
    pipeline.deploy.port = 3000;
  }
  if (id === "bun") {
    pipeline.build.commands = ["bun install", "bun run build"];
    pipeline.deploy.port = 3000;
  }
  if (["python", "django", "fastapi", "flask"].includes(id))
    pipeline.build.commands = [
      "pip install --no-cache-dir -r requirements.txt",
    ];
  if (id === "go") {
    pipeline.build.commands = ["CGO_ENABLED=0 go build -o /app/out/app ."];
    pipeline.deploy.image = "alpine:3.23";
    pipeline.deploy.artifact = "out";
  }
  return { id, name, icon, category, description, pipeline };
}
const pipelineTemplates: PipelineTemplate[] = [
  template(
    "custom",
    "Custom",
    "custom",
    "Custom",
    "Write your own build, test and run steps",
    "alpine:3.23",
    "",
  ),
  template(
    "dockerfile",
    "Dockerfile",
    "docker",
    "Container",
    "Build the Dockerfile in your repository",
    "",
    "",
  ),
  template(
    "static",
    "Static",
    "html5",
    "Frontend",
    "Serve prebuilt static files",
    "alpine:3.23",
    "",
  ),
  template(
    "node",
    "Node.js",
    "nodedotjs",
    "Backend",
    "Install dependencies and run a Node.js server",
    "node:22-alpine",
    "npm start",
  ),
  template(
    "bun",
    "Bun",
    "bun",
    "Backend",
    "Build and run JavaScript with the Bun toolkit",
    "oven/bun:1",
    "bun run start",
  ),
  template(
    "nextjs",
    "Next.js",
    "nextdotjs",
    "Frontend",
    "Build a Next.js application and run its Node.js server",
    "node:22-alpine",
    "npm start",
  ),
  template(
    "vite",
    "Vite",
    "vite",
    "Frontend",
    "Vite SPA built with Node and served as static files",
    "node:22-alpine",
    "",
  ),
  template(
    "astro",
    "Astro",
    "astro",
    "Frontend",
    "Build an Astro site and serve its static output",
    "node:22-alpine",
    "",
  ),
  template(
    "nuxt",
    "Nuxt",
    "nuxt",
    "Frontend",
    "Build Nuxt and run its Nitro server with Node.js",
    "node:22-alpine",
    "node .output/server/index.mjs",
  ),
  template(
    "sveltekit",
    "SvelteKit",
    "svelte",
    "Frontend",
    "Build SvelteKit and run its adapter-node server",
    "node:22-alpine",
    "node build",
  ),
  template(
    "python",
    "Python",
    "python",
    "Backend",
    "Install Python dependencies and run your entrypoint",
    "python:3.13-slim",
    "python main.py",
  ),
  template(
    "django",
    "Django",
    "django",
    "Backend",
    "Install dependencies and serve a Django application",
    "python:3.13-slim",
    "python manage.py runserver 0.0.0.0:$PORT",
  ),
  template(
    "fastapi",
    "FastAPI",
    "fastapi",
    "Backend",
    "Serve a Python ASGI application with Uvicorn",
    "python:3.13-slim",
    "uvicorn main:app --host 0.0.0.0 --port $PORT",
  ),
  template(
    "flask",
    "Flask",
    "flask",
    "Backend",
    "Serve a Flask application with Gunicorn",
    "python:3.13-slim",
    "gunicorn --bind 0.0.0.0:$PORT app:app",
  ),
  template(
    "go",
    "Go",
    "go",
    "Backend",
    "Compile a Go binary and run it in a minimal Alpine image",
    "golang:1.26",
    "./app",
  ),
];

const storefrontPipeline: Pipeline = {
  build: {
    engine: "docker",
    image: "node:22-alpine",
    commands: ["npm ci", "npm run build"],
  },
  test: {
    commands: ["npm test -- --ci"],
    expect_exit_code: 0,
  },
  deploy: {
    command: "npm start",
    port: 3000,
    health_path: "/api/health",
    expect_status: 200,
    health_timeout: 60,
  },
};

/** Routes real shoppers hit, weighted by how often they appear. */
const pages = [
  "/",
  "/",
  "/products/linen-duvet-set",
  "/products/aurora-wool-throw",
  "/products/stoneware-mug-set",
  "/products/oak-serving-board",
  "/collections/winter-sale",
  "/collections/new-arrivals",
  "/search",
  "/cart",
  "/account/orders",
];
const apis = [
  ["GET", "/api/cart"],
  ["POST", "/api/cart/items"],
  ["GET", "/api/inventory/availability"],
  ["POST", "/api/checkout/session"],
  ["GET", "/api/recommendations"],
  ["POST", "/api/webhooks/stripe"],
  ["GET", "/api/health"],
] as const;
function sampleRequest(seed: number) {
  const r = noise(seed);
  const [method, route] =
    r < 0.55
      ? (["GET", pick(pages, seed + 1)] as const)
      : r < 0.72
        ? ([
            "GET",
            `/_next/static/chunks/app-${pick(["4f1a", "9c2e", "b71d", "0e83"], seed + 2)}.js`,
          ] as const)
        : r < 0.8
          ? (["GET", `/_next/image`] as const)
          : pick(apis, seed + 3);
  const s = noise(seed + 4);
  const status =
    route === "/api/checkout/session" && s > 0.93
      ? 502
      : s > 0.985
        ? 500
        : s > 0.95
          ? 404
          : method === "POST" && route === "/api/cart/items"
            ? 201
            : route.startsWith("/_next/static") && s > 0.5
              ? 304
              : 200;
  const base = route.startsWith("/_next/static")
    ? 4
    : route === "/_next/image"
      ? 38
      : route.startsWith("/api/checkout")
        ? 310
        : route.startsWith("/api")
          ? 42
          : 96;
  const duration = round(base * (0.6 + noise(seed + 5) * 0.9), 1);
  return { method, route, status, duration };
}

/* ------------------------------------------------------------------------ */
/* Traffic (live router totals)                                            */

function trafficSnapshot(windowSeconds: number, scale = 1): Traffic {
  const width = windowSeconds / 60;
  const end = Math.floor(NOW / 5000) * 5;
  const start = end - windowSeconds + 5;
  const buckets: TrafficBucket[] = [];
  let requests = 0,
    errors = 0,
    clientErrors = 0,
    duration = 0,
    max = 0;
  for (let i = 0; i < 60; i++) {
    const at = start + i * width;
    const ms = at * 1000;
    const n = Math.round(rps(ms) * width * scale * (0.78 + noise(at) * 0.44));
    const e = noise(at + 0.5) > 0.94 ? 1 + Math.floor(noise(at + 0.7) * 2) : 0;
    const c = Math.round(n * 0.02 * noise(at + 0.3) * 2);
    const avg = latency(ms, at);
    buckets.push({
      at,
      requests: n,
      errors: e,
      average_ms: round(avg),
      cpu_percent: round(
        18 + 16 * load(ms) * (n / (rps(ms) * width || 1)) + noise(at + 0.9) * 6,
      ),
      memory_bytes: Math.round((498 + i * 0.35 + noise(at + 1.1) * 12) * MiB),
    });
    requests += n;
    errors += e;
    clientErrors += c;
    duration += n * avg;
    max = Math.max(max, avg * (3.2 + noise(at + 1.3) * 4));
  }
  const recent = Array.from({ length: 28 }, (_, i) => {
    const sample = sampleRequest(i * 31 + 7);
    return {
      at: iso(NOW - i * 2300 - Math.floor(noise(i + 40) * 1800)),
      method: sample.method,
      route: sample.route,
      status: sample.status,
      duration_ms: sample.duration,
    };
  });
  return {
    total: {
      requests,
      errors,
      client_errors: clientErrors,
      average_ms: round(duration / Math.max(1, requests)),
      max_ms: round(max),
    },
    containers: [
      {
        name: "web",
        cpu_percent: 24.6,
        memory_bytes: 412 * MiB,
        limit_bytes: 1024 * MiB,
        pids: 23,
        app_id: ids.container,
        environment_id: ids.production,
      },
      {
        name: "worker",
        cpu_percent: 3.8,
        memory_bytes: 138 * MiB,
        limit_bytes: 1024 * MiB,
        pids: 11,
        app_id: "ctr_worker",
        environment_id: ids.production,
      },
    ],
    resource_status: "ok",
    sampled_at: iso(NOW - 3000),
    interval_seconds: width,
    buckets,
    recent,
  };
}

/* ------------------------------------------------------------------------ */
/* Stored metric rollups (ObservabilityHistory)                             */

interface MetricPoint {
  at: number;
  metric: string;
  labels: { status_class?: string };
  count: number;
  sum: number;
  min: number;
  max: number;
  partial: boolean;
}
function metricHistory(
  from: number,
  to: number,
  step: number,
  spec: Partial<{
    environment_id: string;
    service_id: string;
    node_id: string;
  }>,
) {
  const scale = spec.environment_id === ids.staging ? 0.04 : 1;
  const points: MetricPoint[] = [];
  const last = Math.floor(NOW / 1000 / step) * step;
  for (
    let at = Math.ceil(from / step) * step;
    at <= Math.min(to, last);
    at += step
  ) {
    const ms = at * 1000;
    const partial = at === last;
    const samples = Math.max(1, step / 5);
    const reqs = Math.round(rps(ms) * step * scale * (0.95 + noise(at) * 0.1));
    const split = [
      ["2xx", Math.round(reqs * 0.962)],
      ["3xx", Math.round(reqs * 0.018)],
      ["4xx", Math.round(reqs * 0.017)],
      ["5xx", noise(at + 2) > 0.9 ? Math.max(1, Math.round(reqs * 0.003)) : 0],
    ] as const;
    for (const [status_class, n] of split)
      if (n)
        points.push({
          at,
          metric: "http.requests",
          labels: { status_class },
          count: n,
          sum: n,
          min: 1,
          max: 1,
          partial,
        });
    // Rollups average whole minutes, so they are smoother than live buckets.
    const avg =
      60 + 26 * load(ms) + noise(at) * 7 + (noise(at * 3) > 0.995 ? 60 : 0);
    points.push({
      at,
      metric: "http.latency_ms",
      labels: {},
      count: reqs,
      sum: reqs * avg,
      min: 3,
      max: avg * 6,
      partial,
    });
    const cpu = spec.node_id
      ? 31 + 22 * load(ms) + noise(at + 3) * 8
      : spec.service_id
        ? 6 + 9 * load(ms) + noise(at + 3) * 4
        : (18 + 16 * load(ms) + noise(at + 3) * 6) * (scale < 1 ? 0.3 : 1);
    points.push({
      at,
      metric: "cpu.percent",
      labels: {},
      count: samples,
      sum: samples * cpu,
      min: cpu * 0.7,
      max: cpu * 1.4,
      partial,
    });
    const memory =
      (spec.node_id ? 5400 : spec.service_id ? 286 : scale < 1 ? 210 : 540) *
      MiB *
      (0.96 + noise(at + 4) * 0.06);
    points.push({
      at,
      metric: "memory.bytes",
      labels: {},
      count: samples,
      sum: samples * memory,
      min: memory,
      max: memory,
      partial,
    });
    const disk = (spec.node_id ? 61_400 : 1_840) * MiB + (at - from) * 2;
    points.push({
      at,
      metric: "disk.bytes",
      labels: {},
      count: samples,
      sum: samples * disk,
      min: disk,
      max: disk,
      partial,
    });
  }
  const deployed = Math.floor((NOW - 12 * MINUTE) / 1000);
  return {
    from,
    to,
    step,
    points,
    deployments:
      spec.service_id || spec.node_id
        ? []
        : [
            { deployment_id: "rel_06", at: deployed, state: "ready" },
            {
              deployment_id: "rel_05",
              at: deployed - 190 * 60,
              state: "ready",
            },
            {
              deployment_id: "rel_04",
              at: deployed - 380 * 60,
              state: "failed",
            },
          ].filter((d) => d.at >= from && d.at <= to),
    dropped_samples: 0,
  };
}

/* ------------------------------------------------------------------------ */
/* Captured requests                                                       */

const clientIps = [
  "203.0.113.24",
  "198.51.100.7",
  "192.0.2.181",
  "203.0.113.90",
  "198.51.100.42",
];
function captured(environment: string): CapturedRequestSummary[] {
  const host =
    environment === ids.staging
      ? "staging.storefront.acme.dev"
      : "storefront.acme.dev";
  return Array.from({ length: 46 }, (_, i) => {
    const seed = i * 17 + 3;
    const sample = sampleRequest(seed);
    const [path, query] =
      sample.route === "/search"
        ? [
            "/search",
            `q=${pick(["wool+throw", "mug", "duvet", "linen"], seed)}`,
          ]
        : sample.route === "/_next/image"
          ? [
              "/_next/image",
              `url=%2Fimages%2F${pick(["throw", "mug", "duvet"], seed)}.jpg&w=640&q=75`,
            ]
          : sample.route.startsWith("/collections")
            ? [sample.route, "page=2"]
            : [sample.route, undefined];
    return {
      id: `req_${String(1000 + i)}`,
      seq: 1000 + i,
      // Oldest first, like the server's ring buffer.
      at: iso(NOW - (46 - i) * 4100 - Math.floor(noise(seed) * 1500)),
      project_id: ids.project,
      environment_id: environment,
      method: sample.method,
      scheme: "https",
      host,
      path,
      query,
      status: sample.status,
      duration_ms: sample.duration,
      request_size:
        sample.method === "POST" ? 180 + Math.floor(noise(seed + 9) * 900) : 0,
      response_size: sample.route.startsWith("/_next/static")
        ? sample.status === 304
          ? 0
          : 48_000 + Math.floor(noise(seed + 8) * 90_000)
        : sample.route.startsWith("/api")
          ? 120 + Math.floor(noise(seed + 8) * 2400)
          : 18_000 + Math.floor(noise(seed + 8) * 40_000),
      client_ip: pick(clientIps, seed + 6),
      ...(i === 41 ? { replay_of: "req_1022" } : {}),
    };
  });
}
function requestDetail(summary: CapturedRequestSummary): CapturedRequest {
  const json = summary.path.startsWith("/api");
  const responseBody =
    summary.path === "/api/cart"
      ? JSON.stringify({
          id: "cart_7Hq2",
          items: [
            { sku: "THROW-AUR-GRY", qty: 1, price: 12900 },
            { sku: "MUG-STN-4", qty: 2, price: 4200 },
          ],
          subtotal: 21300,
          currency: "usd",
        })
      : summary.path === "/api/checkout/session" && summary.status >= 500
        ? JSON.stringify({
            error: "upstream_unavailable",
            message: "Payment provider timed out",
          })
        : summary.path === "/api/checkout/session"
          ? JSON.stringify({
              id: "cs_live_a1B2c3",
              url: "https://checkout.stripe.com/c/pay/cs_live_a1B2c3",
            })
          : json
            ? JSON.stringify({ ok: true })
            : undefined;
  const target = summary.query
    ? `${summary.path}?${summary.query}`
    : summary.path;
  return {
    ...summary,
    proto: "HTTP/2.0",
    request_headers: [
      {
        name: "Accept",
        value: json ? "application/json" : "text/html,application/xhtml+xml",
      },
      { name: "Accept-Encoding", value: "gzip, deflate, br" },
      { name: "Accept-Language", value: "en-US,en;q=0.9" },
      { name: "Cookie", value: "[redacted]", redacted: true },
      {
        name: "User-Agent",
        value:
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 Safari/17.6",
      },
      { name: "X-Forwarded-For", value: summary.client_ip ?? "203.0.113.24" },
      ...(summary.method === "POST"
        ? [{ name: "Content-Type", value: "application/json" }]
        : []),
    ],
    response_headers: [
      {
        name: "Content-Type",
        value: json
          ? "application/json; charset=utf-8"
          : "text/html; charset=utf-8",
      },
      {
        name: "Cache-Control",
        value: json
          ? "private, no-store"
          : "s-maxage=60, stale-while-revalidate",
      },
      { name: "X-Nextjs-Cache", value: json ? "MISS" : "HIT" },
      { name: "X-Content-Type-Options", value: "nosniff" },
      { name: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ],
    request_body:
      summary.method === "POST"
        ? {
            encoding: "text",
            data:
              summary.path === "/api/webhooks/stripe"
                ? JSON.stringify({
                    id: "evt_1QX",
                    type: "checkout.session.completed",
                    data: {
                      object: { id: "cs_live_a1B2c3", amount_total: 21300 },
                    },
                  })
                : JSON.stringify({
                    sku: "THROW-AUR-GRY",
                    qty: 1,
                    card_token: "[redacted]",
                  }),
            size: summary.request_size,
            redacted: summary.path !== "/api/webhooks/stripe",
          }
        : undefined,
    response_body: responseBody
      ? { encoding: "text", data: responseBody, size: summary.response_size }
      : undefined,
    curl: `curl -X ${summary.method} 'https://${summary.host}${target}' -H 'Accept: ${json ? "application/json" : "text/html"}'`,
    replay_blocker:
      summary.path === "/api/webhooks/stripe"
        ? "Webhook requests are signed and cannot be replayed"
        : undefined,
  };
}

/* ------------------------------------------------------------------------ */
/* Logs                                                                     */

function webLog() {
  const start = NOW - 12 * MINUTE + 9000;
  const lines = [
    "> storefront@2.4.0 start",
    "> next start -p 3000",
    "",
    "   ▲ Next.js 15.1.0",
    "   - Local:        http://localhost:3000",
    "   - Network:      http://10.42.0.12:3000",
    "",
    " ✓ Starting...",
    " ✓ Ready in 412ms",
  ];
  for (let i = 0; i < 120; i++) {
    const at = start + 4000 + i * 5800;
    const sample = sampleRequest(i * 13 + 5);
    const level = sample.status >= 500 ? 50 : sample.status >= 400 ? 40 : 30;
    if (i === 37)
      lines.push(
        JSON.stringify({
          level: 40,
          time: at,
          pid: 23,
          msg: "Slow upstream: inventory API took 1840ms",
          route: "/api/inventory/availability",
          duration_ms: 1840,
        }),
      );
    if (sample.status === 502)
      lines.push(
        JSON.stringify({
          level: 50,
          time: at,
          pid: 23,
          msg: "Stripe checkout session failed",
          err: {
            type: "StripeConnectionError",
            message: "Request timed out after 10000ms",
          },
          route: sample.route,
        }),
      );
    lines.push(
      JSON.stringify({
        level,
        time: at,
        pid: 23,
        msg: `${sample.method} ${sample.route} ${sample.status}`,
        status: sample.status,
        duration_ms: sample.duration,
        req_id: `r${(91_000 + i * 7).toString(36)}`,
      }),
    );
  }
  return lines.join("\n") + "\n";
}
/** The worker logs structured JSON with string levels (unlike pino's numbers). */
const wlog = (
  at: number,
  level: string,
  msg: string,
  fields: Record<string, unknown> = {},
) => JSON.stringify({ time: iso(at), level, msg, ...fields });
function workerLog() {
  const start = NOW - 12 * MINUTE + 11_000;
  const lines = [
    "> storefront-worker@2.4.0 start",
    "> node dist/worker.js",
    wlog(start, "info", "Connected to Redis at cache.internal:6379"),
    wlog(
      start + 400,
      "info",
      "Listening on queues: emails, inventory, search-index",
    ),
  ];
  const jobs = [
    ["emails", "order-confirmation", "sent to customer #48213"],
    ["inventory", "sync-sku", "THROW-AUR-GRY stock=42"],
    ["search-index", "reindex-product", "aurora-wool-throw"],
    ["emails", "shipping-update", "order #10492 shipped via UPS"],
    ["inventory", "sync-sku", "MUG-STN-4 stock=118"],
  ];
  for (let i = 0; i < 60; i++) {
    const at = start + 2000 + i * 11_500;
    const [queue, name, detail] = jobs[i % jobs.length];
    if (i === 23)
      lines.push(
        wlog(at, "warn", `job ${name} retry 1/5`, {
          queue,
          err: "ETIMEDOUT from inventory API",
        }),
      );
    else
      lines.push(
        wlog(at, "info", `${name} completed`, {
          queue,
          duration_ms: Math.round(40 + noise(i) * 260),
          detail,
        }),
      );
  }
  return lines.join("\n") + "\n";
}

function logTail(environment: string, deployment?: string) {
  const scale = environment === ids.staging ? 3 : 1;
  const entries = Array.from({ length: 80 }, (_, i) => {
    const worker = i % 4 === 3;
    const at = NOW - (80 - i) * 6400 * scale;
    const sample = sampleRequest(i * 19 + 11);
    const text = worker
      ? wlog(at, "info", "job completed", {
          queue: pick(["emails", "inventory", "search-index"], i),
          duration_ms: Math.round(40 + noise(i) * 260),
        })
      : JSON.stringify({
          level: sample.status >= 500 ? 50 : sample.status >= 400 ? 40 : 30,
          time: at,
          msg: `${sample.method} ${sample.route} ${sample.status}`,
          duration_ms: sample.duration,
        });
    return {
      sequence: 5000 + i,
      at_ms: at,
      text,
      truncated: false,
      stream_id: worker ? "ls_worker_rel_06" : "ls_web_rel_06",
      output: worker ? "worker" : "web",
    };
  });
  // The live feed is newest first.
  return (
    deployment && deployment !== "rel_06" ? entries.slice(0, 20) : entries
  ).reverse();
}

/* ------------------------------------------------------------------------ */
/* Uptime                                                                   */

function uptimeSummary(): UptimeSummary {
  const today = Math.floor(NOW / DAY) * DAY;
  const degraded: Record<number, number> = {
    3: 99.93,
    12: 99.86,
    31: 99.72,
    58: 99.9,
  };
  const history = Array.from({ length: 90 }, (_, i) => {
    const daysAgo = 89 - i;
    const at = today - daysAgo * DAY;
    // Monitoring started when the project was created, 40 days ago.
    if (daysAgo > 40) return { at: iso(at), checks: 0, uptime: 0 };
    const checks =
      daysAgo === 0
        ? Math.floor((NOW - today) / 30_000)
        : daysAgo === 40
          ? 1310
          : 2880;
    return { at: iso(at), checks, uptime: degraded[daysAgo] ?? 100 };
  });
  const checks = Array.from({ length: 80 }, (_, i) => {
    const at = NOW - 12_000 - i * 30_000;
    return {
      at: iso(at),
      ok: true,
      latency_ms: round(
        34 + 14 * load(at) + noise(i + 600) * 16 + (i === 24 ? 120 : 0),
        1,
      ),
    };
  });
  return {
    state: "operational",
    uptime_24h: 100,
    uptime_7d: 99.99,
    uptime_30d: 99.96,
    history,
    checks,
    incidents: [
      {
        start: iso(NOW - 3 * DAY - 4 * HOUR - 17 * MINUTE),
        end: iso(NOW - 3 * DAY - 4 * HOUR - 15 * MINUTE),
        cause: "Readiness check returned HTTP 503 from /api/health",
      },
      {
        start: iso(NOW - 12 * DAY - 9 * HOUR - 41 * MINUTE),
        end: iso(NOW - 12 * DAY - 9 * HOUR - 35 * MINUTE),
        cause: "Connection refused: container web restarting after OOM kill",
      },
      {
        start: iso(NOW - 31 * DAY - 2 * HOUR - 8 * MINUTE),
        end: iso(NOW - 31 * DAY - 1 * HOUR - 56 * MINUTE),
        cause: "Readiness check timed out after 10s",
      },
    ],
  };
}

/* ------------------------------------------------------------------------ */
/* Scheduled jobs                                                          */

const cronImage = "registry.internal/acme/storefront-web@sha256:4b1d0e5f8a2c";
function cronData(): CronSnapshot & { logs: Record<string, string> } {
  const base = {
    project_id: ids.project,
    container_id: ids.container,
    timezone: "UTC",
    created_at: ago(60 * 24 * 32),
  };
  const defs = [
    {
      id: "cron_catalog",
      name: "Sync product catalog",
      schedule: "*/15 * * * *",
      description: "Every 15 minutes",
      command: "npm run jobs:sync-catalog",
      every: 15,
      offset: 6,
      duration: 18_400,
      timeout: 300,
    },
    {
      id: "cron_carts",
      name: "Abandoned cart emails",
      schedule: "0 * * * *",
      description: "At minute 0 of every hour",
      command: "node scripts/abandoned-carts.mjs --since=1h",
      every: 60,
      offset: 30,
      duration: 7_900,
      timeout: 600,
    },
    {
      id: "cron_sitemap",
      name: "Rebuild sitemap",
      schedule: "0 3 * * *",
      description: "At 03:00 every day",
      command: "npm run sitemap -- --ping",
      every: 1440,
      offset: 750,
      duration: 41_200,
      timeout: 900,
    },
    {
      id: "cron_sessions",
      name: "Purge expired sessions",
      schedule: "30 4 * * 0",
      description: "At 04:30 on Sunday",
      command: "npx prisma db execute --file scripts/purge-sessions.sql",
      every: 10080,
      offset: 660,
      duration: 2_300,
      timeout: 120,
    },
  ] as const;
  const runs: CronRun[] = [];
  const logs: Record<string, string> = {};
  for (const def of defs) {
    const count = def.every <= 60 ? 6 : 2;
    for (let i = 0; i < count; i++) {
      const started = NOW - (def.offset + i * def.every) * MINUTE;
      const failed = def.id === "cron_catalog" && i === 2;
      const duration = Math.round(def.duration * (0.8 + noise(started) * 0.4));
      const run: CronRun = {
        id: `run_${def.id.slice(5)}_${i}`,
        job_id: def.id,
        project_id: ids.project,
        trigger: def.id === "cron_carts" && i === 1 ? "manual" : "schedule",
        status: failed ? "failed" : "succeeded",
        exit_code: failed ? 1 : 0,
        started_at: iso(started),
        finished_at: iso(started + duration),
        duration_ms: duration,
        image: cronImage,
        command: def.command,
        error: failed ? "Process exited with code 1" : undefined,
      };
      runs.push(run);
      logs[run.id] = cronLog(def.id, started, duration, failed);
    }
  }
  runs.sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at));
  const jobs: CronJob[] = defs.map((def) => {
    const last = runs.find((r) => r.job_id === def.id) ?? null;
    const nextIn = def.every - def.offset;
    return {
      ...base,
      id: def.id,
      name: def.name,
      schedule: def.schedule,
      schedule_description: def.description,
      command: def.command,
      timeout_seconds: def.timeout,
      enabled: def.id !== "cron_sessions",
      updated_at: ago(60 * 24 * 3),
      next_run_at:
        def.id === "cron_sessions" ? null : iso(NOW + nextIn * MINUTE),
      next_run_human:
        def.id === "cron_sessions"
          ? undefined
          : nextIn < 60
            ? `in ${nextIn} minutes`
            : `in ${Math.round(nextIn / 60)} hours`,
      running: false,
      last_run: last,
    };
  });
  return {
    jobs,
    runs,
    containers: [
      { id: ids.container, name: "web", image: cronImage },
      {
        id: "ctr_worker",
        name: "worker",
        image: "registry.internal/acme/storefront-worker@sha256:9e27c4a1d3b0",
      },
    ],
    active_image: cronImage,
    has_active_image: true,
    can_manage: true,
    can_run: true,
    logs,
  };
}
function cronLog(
  job: string,
  started: number,
  duration: number,
  failed: boolean,
) {
  const t = (offset: number) => iso(started + offset);
  if (job === "cron_catalog")
    return [
      `${t(0)} Pulling product feed from https://pim.acme.dev/export/products.json`,
      `${t(1900)} Received 1,284 products (3.2 MB)`,
      ...(failed
        ? [
            `${t(4200)} Upserting products… 612/1284`,
            `${t(9100)} ERROR PrismaClientKnownRequestError: Unique constraint failed on the fields: (\`sku\`)`,
            `${t(9100)}   at upsertProduct (jobs/sync-catalog.ts:88:15)`,
            `${t(9200)} Sync aborted; 612 products updated before failure`,
          ]
        : [
            `${t(4200)} Upserting products… 1284/1284`,
            `${t(duration - 2600)} Updated 37 products, 2 new, 1 archived`,
            `${t(duration - 900)} Revalidated 40 product pages`,
            `${t(duration)} Done in ${(duration / 1000).toFixed(1)}s`,
          ]),
      "",
    ].join("\n");
  if (job === "cron_carts")
    return [
      `${t(0)} Looking for carts idle since ${t(-HOUR)}`,
      `${t(1200)} Found 23 abandoned carts with a known email`,
      `${t(duration - 800)} Queued 23 reminder emails (template: cart-reminder-v3)`,
      `${t(duration)} Done in ${(duration / 1000).toFixed(1)}s`,
      "",
    ].join("\n");
  if (job === "cron_sitemap")
    return [
      `${t(0)} Generating sitemap for https://storefront.acme.dev`,
      `${t(14_000)} Wrote sitemap-products.xml (1,284 URLs)`,
      `${t(22_000)} Wrote sitemap-collections.xml (46 URLs)`,
      `${t(duration - 1200)} Pinged Google and Bing`,
      `${t(duration)} Done in ${(duration / 1000).toFixed(1)}s`,
      "",
    ].join("\n");
  return [
    `${t(0)} Deleted 8,412 expired sessions`,
    `${t(duration)} Done`,
    "",
  ].join("\n");
}

/* ------------------------------------------------------------------------ */
/* Activity                                                                 */

function projectActivity(): ActivityEntry[] {
  const rows: [number, string, string, string, string?][] = [
    [12, "project.deployment.completed", "storefront · 8f3c2a1", "System"],
    [14, "project.deploy", "storefront · main", "alan", "token"],
    [
      48,
      "environment.secret.write",
      "Production · STRIPE_WEBHOOK_SECRET",
      "priya",
    ],
    [95, "cron.run", "Abandoned cart emails", "alan"],
    [202, "project.deployment.completed", "storefront · c41d9e0", "System"],
    [205, "project.redeploy", "storefront · c41d9e0", "priya"],
    [392, "project.deployment.failed", "storefront · 77ab210", "System"],
    [396, "project.deploy", "storefront · main", "marcus"],
    [
      60 * 6,
      "environment.routing_rules.update",
      "Production · 6 rules",
      "priya",
    ],
    [
      60 * 9,
      "environment.hooks.update",
      "Production · Run database migrations",
      "alan",
    ],
    [60 * 26, "route.claim", "www.acmeshop.com/", "alan"],
    [60 * 27, "domain.verify", "acmeshop.com", "alan"],
    [
      60 * 30,
      "environment.limits.update",
      "Production · 1 GiB, 1 CPU",
      "marcus",
    ],
    [60 * 51, "cron.update", "Sync product catalog", "priya"],
    [
      60 * 74,
      "environment.binding.update",
      "Production · database → postgres",
      "alan",
    ],
    [
      60 * 98,
      "volume.attach",
      "storefront-uploads → /app/public/uploads",
      "alan",
    ],
    [
      60 * 24 * 6,
      "environment.maintenance.update",
      "Production · maintenance off",
      "marcus",
    ],
    [
      60 * 24 * 9,
      "project.source.update",
      "github.com/acme/storefront · main",
      "alan",
    ],
    [60 * 24 * 40, "project.create", "storefront", "alan"],
  ];
  return rows.map(([minutes, action, target, actor, source], i) => ({
    id: 9000 - i,
    at: ago(minutes),
    actor: actor === "System" ? "" : actor,
    actor_id: actor === "System" ? "" : `usr_${actor}`,
    action,
    target,
    scope: "storefront",
    scope_id: ids.project,
    source: source ?? (actor === "System" ? "system" : "session"),
  }));
}

/* ------------------------------------------------------------------------ */
/* Environment settings                                                    */

/** Built lazily: `ids` is not initialised yet while world.ts imports this. */
const inputs = (): Record<
  string,
  {
    version: number;
    build: Record<string, string>;
    runtime: Record<string, string>;
  }
> => ({
  [ids.production]: {
    version: 7,
    build: {
      NEXT_PUBLIC_STORE_URL: "https://storefront.acme.dev",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_live_51Nq8tAcmeStorefront",
      NEXT_PUBLIC_ANALYTICS_ID: "G-7K2QX9PL4M",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    runtime: {
      NODE_ENV: "production",
      LOG_LEVEL: "info",
      REVALIDATE_SECONDS: "60",
      INVENTORY_API_URL: "https://inventory.internal.acme.dev",
      IMAGE_CDN_URL: "https://images.acme.dev",
    },
  },
  [ids.staging]: {
    version: 3,
    build: {
      NEXT_PUBLIC_STORE_URL: "https://staging.storefront.acme.dev",
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_51Nq8tAcmeStorefront",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    runtime: {
      NODE_ENV: "production",
      LOG_LEVEL: "debug",
      REVALIDATE_SECONDS: "10",
      INVENTORY_API_URL: "https://inventory.staging.acme.dev",
    },
  },
});
const envName = (env: string) =>
  env === ids.staging ? "Staging" : "Production";

/* ------------------------------------------------------------------------ */

export function installProjectFixtures(world: World) {
  const { db, server } = world;
  const env = "projects/:id/environments/:env";

  // A richer base project: Next.js pipeline, a background worker, two
  // previews and a custom domain next to the platform hostname.
  const project = world.project;
  Object.assign(project, {
    build_type: "nextjs",
    pipeline: storefrontPipeline,
    has_git_token: true,
    webhook_secret: "whsec_9f2c7e1a4b8d3f60c5e2a7b1",
    webhook_filters: {
      branches: ["main", "release/*"],
      include_paths: [],
      exclude_paths: ["docs/**", "*.md"],
      skip_markers: ["[skip ci]", "[ci skip]"],
    },
  });
  const web = db.containers.find((c) => c.id === ids.container);
  if (web) Object.assign(web, { build_type: "nextjs", root_dir: "." });
  db.containers.push({
    id: "ctr_worker",
    name: "worker",
    project_id: ids.project,
    root_dir: "worker",
    build_type: "node",
    port: 9464,
    status: "running",
    active_deployment: "crel_8f3c2a1_worker",
    release_id: "rel_06",
  });
  // Every successful build ships both containers.
  for (const release of db.releases)
    if (release.status !== "failed" && release.container_releases?.length === 1)
      release.container_releases.push(
        `${release.container_releases[0]}_worker`,
      );
  // Staging runs its own copy of both containers from the develop branch.
  db.releases.push({
    id: "rel_stg_03",
    project_id: ids.project,
    environment_id: ids.staging,
    branch: "develop",
    status: "ready",
    created: ago(47),
    commit: "b5e19d4",
    container_releases: ["crel_b5e19d4", "crel_b5e19d4_worker"],
    redeployable: true,
  });
  db.logs.rel_stg_03 = buildLog("ready", "b5e19d4");
  db.containers.push(
    {
      id: "ctr_web_staging",
      environment_id: ids.staging,
      name: "web",
      project_id: ids.project,
      root_dir: ".",
      build_type: "nextjs",
      port: 3000,
      status: "running",
      active_deployment: "crel_b5e19d4",
      release_id: "rel_stg_03",
    },
    {
      id: "ctr_worker_staging",
      environment_id: ids.staging,
      name: "worker",
      project_id: ids.project,
      root_dir: "worker",
      build_type: "node",
      port: 9464,
      status: "running",
      active_deployment: "crel_b5e19d4_worker",
      release_id: "rel_stg_03",
    },
  );
  db.routes.push(
    {
      id: "rt_custom",
      host: "acmeshop.com",
      path_prefix: "/",
      strip_prefix: false,
      port: 3000,
      container_id: ids.container,
      url: "https://acmeshop.com",
      force_https: true,
    },
    {
      id: "rt_www",
      host: "www.acmeshop.com",
      path_prefix: "/",
      strip_prefix: false,
      port: 3000,
      container_id: ids.container,
      url: "https://www.acmeshop.com",
      force_https: true,
    },
    {
      id: "rt_staging",
      environment_id: ids.staging,
      host: "staging.storefront.acme.dev",
      path_prefix: "/",
      strip_prefix: false,
      port: 3000,
      container_id: ids.container,
      url: "https://staging.storefront.acme.dev",
      force_https: true,
    },
  );
  db.previews.push(
    {
      id: "prv_checkout_v2",
      project_id: ids.project,
      branch: "feature/checkout-v2",
      status: "running",
      commit: "a91f0c2",
      active_deployment: "crel_a91f0c2",
      addresses: ["https://feature-checkout-v2.preview.storefront.acme.dev"],
    },
    {
      id: "prv_gift_cards",
      project_id: ids.project,
      branch: "feature/gift-cards",
      status: "running",
      commit: "3d07be9",
      sleeping: true,
      active_deployment: "crel_3d07be9",
      addresses: ["https://feature-gift-cards.preview.storefront.acme.dev"],
    },
  );

  /* ---- Containers & runtime logs ---- */
  server
    .get("pipeline/templates", pipelineTemplates)
    .get("containers/:id/logs", ({ params }) => ({
      log: params.id.startsWith("ctr_worker") ? workerLog() : webLog(),
    }))
    .get(`${env}/limits`, ({ params }) => ({
      environment_id: params.env,
      environment: envName(params.env),
      limits:
        params.env === ids.staging
          ? { memory_mb: 512 }
          : { memory_mb: 1024, cpus: 1, pids_limit: 256 },
      defaults: { memory_mb: 512, cpus: 1, pids_limit: 512 },
      version: params.env === ids.staging ? 1 : 3,
    }));

  /* ---- Retained logs ---- */
  const inEnvironment = (environment: string) =>
    db.releases.filter((r) =>
      environment === ids.production
        ? !r.environment_id && !r.preview_id
        : r.environment_id === environment,
    );
  server
    .get(`${env}/deployments`, ({ params }) => ({
      deployments: inEnvironment(params.env).map((r) => {
        const active =
          r.id === project.active_deployment ||
          (params.env !== ids.production && r.status === "ready");
        return {
          id: r.id,
          state: active ? "running" : r.status,
          artifact_id:
            r.status === "failed" ? undefined : `art_${r.commit ?? r.id}`,
          active,
          created_at: Math.floor(Date.parse(r.created) / 1000),
        };
      }),
    }))
    .get(`${env}/log-streams`, ({ params, query }) => {
      const deployment = query.get("deployment");
      const releases = inEnvironment(params.env)
        .filter((r) => r.status !== "failed")
        .filter((r) => !deployment || r.id === deployment);
      return {
        streams: releases.flatMap((r) => [
          {
            id: `ls_web_${r.id}`,
            deployment_id: r.id,
            source: "stdout",
            output: "web",
          },
          {
            id: `ls_worker_${r.id}`,
            deployment_id: r.id,
            source: "stdout",
            output: "worker",
          },
          {
            id: `ls_web_err_${r.id}`,
            deployment_id: r.id,
            source: "stderr",
            output: "web",
          },
        ]),
      };
    })
    .get(`${env}/log-streams/:stream/entries`, ({ params }) => {
      const worker = params.stream.includes("worker");
      const text = worker ? workerLog() : webLog();
      return {
        entries: text
          .trimEnd()
          .split("\n")
          .slice(0, 80)
          .map((line, i) => ({
            sequence: i + 1,
            at_ms: NOW - 12 * MINUTE + 9000 + i * 5800,
            text: line,
            truncated: false,
            stream_id: params.stream,
            output: worker ? "worker" : "web",
          })),
        next_cursor: "c80",
      };
    })
    .onLive("log_tail", (spec) => {
      const s = spec as Extract<LiveSubscription, { topic: "log_tail" }>;
      return logTail(s.environment_id, s.deployment_id);
    });

  /* ---- Traffic & metrics ---- */
  server
    .get("projects/:id/traffic", ({ query }) =>
      trafficSnapshot(Number(query.get("window") || 300)),
    )
    .onLive("traffic", (spec) =>
      trafficSnapshot((spec as { window: number }).window || 300),
    )
    .get(`${env}/metrics`, ({ params, query }) => {
      const to = Number(query.get("to")) || Math.floor(NOW / 1000);
      return metricHistory(
        Number(query.get("from")) || to - 86_400,
        to,
        Number(query.get("step")) || 60,
        { environment_id: params.env },
      );
    })
    .onLive("metrics", (spec) => {
      const to = Math.ceil(NOW / 60_000) * 60;
      return metricHistory(to - 600, to, 60, spec as Record<string, string>);
    });

  /* ---- Captured requests ---- */
  server
    .onLive("requests", (spec) => {
      const environment = (spec as { environment_id: string }).environment_id;
      return {
        environment_id: environment,
        enabled: true,
        capture_bodies: environment !== ids.production,
        capacity: 200,
        body_limit: 64 * 1024,
        can_manage: true,
        can_replay: true,
        requests: captured(environment),
      } satisfies RequestsSnapshot;
    })
    .get(`${env}/requests/:request`, ({ params }) => {
      const summary = captured(params.env).find((r) => r.id === params.request);
      return summary ? requestDetail(summary) : undefined;
    });

  /* ---- Uptime, cron, activity ---- */
  const cron = cronData();
  const { logs: cronLogs, ...cronSnapshot } = cron;
  server
    .onLive("uptime", uptimeSummary())
    .onLive("cron", cronSnapshot)
    .get("projects/:id/cron/runs/:run", ({ params }) => {
      const run = cron.runs.find((r) => r.id === params.run);
      return run && { ...run, log: cronLogs[run.id] ?? "" };
    })
    .onLive("project_activity", projectActivity());

  /* ---- Pipeline: deployment hooks ---- */
  server.get(`${env}/hooks`, ({ params }) => ({
    version: params.env === ids.staging ? 2 : 5,
    hooks: [
      {
        id: "hook_migrate",
        name: "Run database migrations",
        phase: "pre_deploy",
        ordinal: 0,
        argv: ["npx", "prisma", "migrate", "deploy"],
        output: "web",
        timeout_seconds: 120,
        limits: { memory_mb: 256, cpus: 0.5 },
        secrets: ["DATABASE_URL"],
        connections: ["postgres"],
        retry_safe: true,
        rollback_check: true,
      },
      {
        id: "hook_revalidate",
        name: "Revalidate product pages",
        phase: "release",
        ordinal: 0,
        argv: ["node", "scripts/revalidate.mjs", "--tag=products"],
        output: "web",
        timeout_seconds: 60,
        limits: { memory_mb: 128, cpus: 0.25 },
        secrets: ["REVALIDATE_TOKEN"],
        retry_safe: true,
      },
      {
        id: "hook_notify",
        name: "Post release to #storefront",
        phase: "post_deploy",
        ordinal: 0,
        argv: ["node", "scripts/notify-slack.mjs"],
        timeout_seconds: 30,
        limits: { memory_mb: 64, cpus: 0.1 },
        secrets: ["SLACK_WEBHOOK_URL"],
      },
    ],
  }));

  /* ---- Environment: settings tab ---- */
  const placementOptions = [
    { id: "node_fra1", name: "fra-1", state: "ready", kind: "agent" },
    { id: "node_iad1", name: "iad-1", state: "ready", kind: "agent" },
    { id: "node_sfo2", name: "sfo-2", state: "draining", kind: "agent" },
  ];
  server
    .get(`${env}/placement`, ({ params }) => ({
      revision: 2,
      preferred_node_id: params.env === ids.production ? "node_iad1" : "",
    }))
    .get("workspaces/:ws/placement-options", placementOptions)
    .onLive("placements", placementOptions)
    .get(`${env}/protection`, ({ params }) =>
      params.env === ids.staging
        ? {
            mode: "password",
            version: "4",
            editable: true,
            password_configured: true,
            bypass_token_configured: true,
            public_paths: ["/api/webhooks/stripe", "/api/health"],
          }
        : {
            mode: "off",
            version: "2",
            editable: true,
            password_configured: false,
            bypass_token_configured: false,
            public_paths: [],
          },
    )
    .get("projects/:id/previews/protection", {
      mode: "login",
      version: "3",
      editable: true,
      password_configured: false,
      bypass_token_configured: false,
      public_paths: ["/api/health"],
    });

  /* ---- Environment: variables tab ---- */
  server
    .get(
      `${env}/inputs`,
      ({ params }) => inputs()[params.env] ?? inputs()[ids.production],
    )
    .get(`${env}/secrets`, ({ params }) =>
      params.env === ids.staging
        ? [
            { name: "DATABASE_URL", version: 1 },
            { name: "STRIPE_SECRET_KEY", version: 1 },
          ]
        : [
            { name: "DATABASE_URL", version: 2 },
            { name: "NEXTAUTH_SECRET", version: 2 },
            { name: "REVALIDATE_TOKEN", version: 1 },
            { name: "SENDGRID_API_KEY", version: 1 },
            { name: "STRIPE_SECRET_KEY", version: 3 },
            { name: "STRIPE_WEBHOOK_SECRET", version: 4 },
          ],
    )
    .get(`${env}/service-bindings`, [
      { id: "bind_database", alias: "database", service_id: "svc_postgres" },
      { id: "bind_cache", alias: "cache", service_id: "svc_redis" },
    ])
    .get(`${env}/env-groups`, ({ params }) => ({
      available: [
        { id: "eg_observability", name: "observability" },
        { id: "eg_payments", name: "payments-shared" },
        { id: "eg_email", name: "transactional-email" },
      ],
      linked:
        params.env === ids.staging
          ? [{ id: "eg_observability", name: "observability" }]
          : [
              { id: "eg_observability", name: "observability" },
              { id: "eg_payments", name: "payments-shared" },
            ],
      variables: [
        {
          name: "OTEL_EXPORTER_OTLP_ENDPOINT",
          scope: "runtime",
          group_id: "eg_observability",
          group: "observability",
          overridden: false,
        },
        {
          name: "SENTRY_DSN",
          scope: "runtime",
          group_id: "eg_observability",
          group: "observability",
          overridden: false,
        },
        {
          name: "STRIPE_API_VERSION",
          scope: "runtime",
          group_id: "eg_payments",
          group: "payments-shared",
          overridden: false,
        },
        {
          name: "LOG_LEVEL",
          scope: "runtime",
          group_id: "eg_observability",
          group: "observability",
          overridden: true,
        },
      ],
      can_link: true,
    }))
    .get(`${env}/diff`, [
      {
        name: "NEXT_PUBLIC_STORE_URL",
        scope: "build",
        left: { value: "https://storefront.acme.dev", secret: false },
        right: { value: "https://staging.storefront.acme.dev", secret: false },
        status: "different",
      },
      {
        name: "NEXT_PUBLIC_ANALYTICS_ID",
        scope: "build",
        left: { value: "G-7K2QX9PL4M", secret: false },
        right: null,
        status: "missing_right",
      },
      {
        name: "LOG_LEVEL",
        scope: "runtime",
        left: { value: "info", secret: false },
        right: { value: "debug", secret: false },
        status: "different",
      },
      {
        name: "IMAGE_CDN_URL",
        scope: "runtime",
        left: { value: "https://images.acme.dev", secret: false },
        right: null,
        status: "missing_right",
      },
      {
        name: "STRIPE_WEBHOOK_SECRET",
        scope: "runtime",
        left: { value: "", secret: true },
        right: null,
        status: "missing_right",
      },
    ]);

  /* ---- Environment: permissions tab ---- */
  server
    .get(`${env}/access`, ({ params }) => ({
      version: 2,
      denies:
        params.env === ids.production
          ? [
              {
                subject_type: "role",
                subject_id: "contractor",
                permission: "environment.secrets.manage",
              },
              {
                subject_type: "role",
                subject_id: "contractor",
                permission: "deploy",
              },
              {
                subject_type: "user",
                subject_id: "usr_jamie",
                permission: "containers.exec",
              },
            ]
          : [],
    }))
    .get("permissions", {
      permissions: [
        ["project.view", "View project", "Projects"],
        ["deploy", "Deploy", "Projects"],
        ["logs.view", "View logs", "Observability"],
        ["traffic.view", "View traffic", "Observability"],
        ["containers.exec", "Open a terminal", "Containers"],
        ["files.read", "Browse container files", "Containers"],
        ["project.environment", "Edit environment variables", "Environments"],
        [
          "environment.secrets.manage",
          "Manage runtime secrets",
          "Environments",
        ],
        ["environment.promote", "Promote releases", "Environments"],
        ["domains.manage", "Manage domains", "Domains"],
      ].map(([key, label, group]) => ({
        key,
        label,
        group,
        description: `${label} in this project`,
        scope: "project",
      })),
      icons: [],
    });

  /* ---- Domains ---- */
  const rules = {
    rules: [
      {
        kind: "redirect",
        match: "exact",
        path: "/shop",
        target: "/collections/all",
        status: 301,
        preserve_query: true,
      },
      {
        kind: "redirect",
        match: "wildcard",
        path: "/blog/*",
        target: "https://blog.acme.dev/*",
        status: 308,
        preserve_query: true,
      },
      {
        kind: "redirect",
        match: "prefix",
        path: "/gift-cards",
        target: "/products/gift-card",
        status: 302,
      },
      {
        kind: "rewrite",
        match: "exact",
        path: "/sitemap.xml",
        target: "/api/sitemap",
      },
      { kind: "rewrite", match: "prefix", path: "/p/", target: "/products/" },
      {
        kind: "header",
        match: "prefix",
        path: "/",
        action: "set",
        name: "X-Content-Type-Options",
        value: "nosniff",
      },
      {
        kind: "header",
        match: "prefix",
        path: "/",
        action: "set",
        name: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
      },
      {
        kind: "header",
        match: "prefix",
        path: "/_next/static",
        action: "set",
        name: "Cache-Control",
        value: "public, max-age=31536000, immutable",
      },
      {
        kind: "header",
        match: "prefix",
        path: "/",
        action: "remove",
        name: "X-Powered-By",
      },
    ],
    version: "r7",
    can_manage: true,
  };
  const eligible: EligibleDomain[] = [
    { name: "acme.dev", coverage: "descendants", policy: "all" },
    { name: "acmeshop.com", coverage: "apex", policy: "selected" },
  ];
  server
    .get(`${env}/routing-rules`, rules)
    .onLive("routing_rules", rules)
    .get(`${env}/eligible-domains`, eligible)
    .get("projects/:id/eligible-domains", eligible);

  /* ---- Source ---- */
  server.get("projects/:id/source/external-config", [
    {
      root_dir: ".",
      configs: [
        {
          file: "vercel.json",
          platform: "Vercel",
          fields: [
            {
              name: "buildCommand",
              target: "pipeline.build.commands",
              source: "manual",
              value: "next build",
            },
            {
              name: "outputDirectory",
              target: "pipeline.deploy.artifact",
              source: "unsupported",
              value: ".next",
            },
            {
              name: "headers",
              target: "routing_rules",
              source: "external",
              value: "2 header rules",
            },
            {
              name: "crons",
              target: "cron",
              source: "unsupported",
              value: null,
            },
          ],
          warnings: [
            "vercel.json `crons` are not imported; use Scheduled Jobs instead.",
          ],
        },
      ],
    },
    {
      root_dir: "worker",
      configs: [
        {
          file: "Procfile",
          platform: "Heroku",
          fields: [
            {
              name: "worker",
              target: "pipeline.deploy.command",
              source: "external",
              value: "node dist/worker.js",
            },
          ],
          warnings: [],
        },
      ],
    },
  ]);
}
