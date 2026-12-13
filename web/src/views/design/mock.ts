import type { LogEntry } from "../../ds";

export type SliceState = "ready" | "building" | "error";

export const project = {
  name: "acme-storefront",
  workspace: "Acme",
  plan: "Team",
};

export const deployment = {
  id: "dpl_7f3a9c1e",
  short: "7f3a9c1",
  author: "Alan Moreno",
  created: "Dec 13",
  createdAgo: "2h ago",
  environment: "Production",
  branch: "main",
  commit: "3f9c2ab",
  message: "Cache product grid queries at the edge (#482)",
  domains: [
    "acme.shop",
    "www.acme.shop",
    "acme-storefront-7f3a9c1.startship.app",
  ],
  node: "fra-1 · hetzner-cx32",
  image: "registry.acme.internal/storefront:3f9c2ab",
  imageSize: "184 MB",
};

export const durations: Record<SliceState, string> = {
  ready: "48s",
  building: "1m 12s",
  error: "21s",
};

const t = (s: number) => {
  const ms = Math.round(s * 1000) + 11_000 + ((s * 7919) % 97);
  const v = 14 * 3600 + 2 * 60 + Math.floor(ms / 1000);
  const hh = String(Math.floor(v / 3600)).padStart(2, "0");
  const mm = String(Math.floor((v % 3600) / 60)).padStart(2, "0");
  const ss = String(v % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}.${String(Math.floor(ms % 1000)).padStart(3, "0")}`;
};

const baseLog: Array<[number, string, LogEntry["level"]?]> = [
  [0, "Build queued on fra-1 (hetzner-cx32, 4 vCPU, 8 GB)"],
  [0.4, "Cloning github.com/acme/storefront (branch: main, commit: 3f9c2ab)"],
  [1.1, "Cloning completed: 612ms"],
  [1.2, "Restored build cache from dpl_5c21e0b (312 MB)"],
  [1.6, "Detected Dockerfile, using BuildKit"],
  [2.0, "#4 [deps 1/3] FROM node:22-alpine", "muted"],
  [2.1, "#5 [deps 2/3] COPY package.json pnpm-lock.yaml ./", "muted"],
  [3.4, "#6 [deps 3/3] RUN pnpm install --frozen-lockfile", "muted"],
  [
    9.8,
    'Warning: engines.node ">=18" in package.json will resolve to Node 22 on the next major',
    "warn",
  ],
  [14.2, "Packages: +684 resolved, 684 reused, 0 downloaded"],
  [15.0, "#7 [build 1/2] RUN pnpm build", "muted"],
  [27.5, "✓ Compiled 214 routes in 12.4s"],
];
const readyTail: typeof baseLog = [
  [31.0, "#8 exporting layers 184 MB"],
  [36.2, "Pushed registry.acme.internal/storefront:3f9c2ab"],
  [38.0, "Starting 3 containers (web ×2, worker ×1)"],
  [44.1, "Health check passed: GET /healthz 200 in 38ms"],
  [46.9, "Traffic switched: 100% → dpl_7f3a9c1e"],
  [48.0, "Deployment ready"],
];
const errorTail: typeof baseLog = [
  [
    19.6,
    "Error: Cannot find module '@acme/ui/grid' imported from app/products/page.tsx",
    "error",
  ],
  [
    19.7,
    "  at resolveModule (node_modules/.pnpm/vite@7.2.2/dist/node/chunks/dep.js:4021:11)",
    "error",
  ],
  [21.0, 'Error: Command "pnpm build" exited with 1', "error"],
];

export function buildLog(state: SliceState): LogEntry[] {
  const lines =
    state === "ready"
      ? [...baseLog, ...readyTail]
      : state === "error"
        ? [...baseLog.slice(0, 10), ...errorTail]
        : baseLog.slice(0, 11);
  return lines.map(([s, text, level], i) => ({
    id: i,
    time: t(s),
    text,
    level,
  }));
}

export const containers = [
  {
    name: "web-1",
    service: "web",
    status: "running",
    cpu: 12,
    mem: 41,
    memLabel: "328 MB",
    restarts: 0,
    uptime: "2h 4m",
  },
  {
    name: "web-2",
    service: "web",
    status: "running",
    cpu: 9,
    mem: 38,
    memLabel: "304 MB",
    restarts: 0,
    uptime: "2h 4m",
  },
  {
    name: "worker-1",
    service: "worker",
    status: "running",
    cpu: 31,
    mem: 62,
    memLabel: "496 MB",
    restarts: 1,
    uptime: "1h 52m",
  },
];

export const hooks = [
  {
    name: "Run migrations",
    phase: "pre-deploy",
    status: "succeeded",
    duration: "6.2s",
  },
  {
    name: "Warm product cache",
    phase: "post-deploy",
    status: "succeeded",
    duration: "3.1s",
  },
  {
    name: "Notify #releases",
    phase: "post-deploy",
    status: "succeeded",
    duration: "0.4s",
  },
];

export const history = [
  {
    id: "7f3a9c1",
    status: "running",
    message: "Cache product grid queries at the edge (#482)",
    branch: "main",
    env: "Production",
    author: "Alan Moreno",
    duration: "48s",
    ago: "2h",
    current: true,
  },
  {
    id: "e19b44d",
    status: "running",
    message: "Add size filter to collection pages",
    branch: "feat/size-filter",
    env: "Preview",
    author: "Rin Okafor",
    duration: "52s",
    ago: "5h",
  },
  {
    id: "5c21e0b",
    status: "canceled",
    message: "Bump stripe-node to 17.4",
    branch: "main",
    env: "Production",
    author: "Dependabot",
    duration: "—",
    ago: "8h",
  },
  {
    id: "a03f7d2",
    status: "failed",
    message: "Move checkout to server actions",
    branch: "checkout-v2",
    env: "Preview",
    author: "Jun Park",
    duration: "21s",
    ago: "1d",
  },
  {
    id: "9bd11c8",
    status: "running",
    message: "Fix CLS on product hero image",
    branch: "main",
    env: "Production",
    author: "Alan Moreno",
    duration: "46s",
    ago: "1d",
  },
  {
    id: "4410aa9",
    status: "running",
    message: "Translate footer to es-MX",
    branch: "main",
    env: "Production",
    author: "Rin Okafor",
    duration: "44s",
    ago: "2d",
  },
];

export const activity = [
  {
    label: "Traffic switched to this deployment",
    time: "14:02:58",
    kind: "ready" as const,
  },
  {
    label: "Health check passed on 3 containers",
    time: "14:02:55",
    kind: "ready" as const,
  },
  { label: "Image pushed · 184 MB", time: "14:02:47", kind: "info" as const },
  {
    label: "Build started on fra-1",
    time: "14:02:11",
    kind: "queued" as const,
  },
  {
    label: "Triggered by push to main",
    time: "14:02:10",
    kind: "queued" as const,
  },
];

// 24 hourly buckets
export const requests = [
  420, 380, 350, 310, 290, 300, 360, 520, 780, 960, 1040, 1120, 1180, 1100,
  1060, 1150, 1240, 1310, 1220, 980, 840, 720, 610, 540,
];
export const errors = [
  2, 1, 1, 0, 0, 1, 2, 3, 4, 3, 5, 4, 3, 2, 6, 9, 4, 3, 2, 2, 1, 1, 1, 0,
];
export const latency = [
  88, 84, 80, 79, 81, 83, 90, 104, 118, 122, 126, 131, 129, 124, 120, 128, 135,
  140, 132, 118, 106, 98, 94, 90,
];
