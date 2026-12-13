/** Seeded sample data for the chart gallery. Shapes mirror the API's traffic buckets and deployment list. */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export const NOW = Date.UTC(2026, 11, 13, 16, 0);
const HOUR = 3600_000;

export function traffic(hours = 24, step = 15 * 60_000) {
  const rand = rng(7);
  const n = Math.round((hours * HOUR) / step) + 1;
  const x = Array.from({ length: n }, (_, i) => NOW - (n - 1 - i) * step);
  const requests: number[] = [],
    errors: number[] = [],
    client: number[] = [],
    p50: number[] = [],
    p95: number[] = [],
    p99: number[] = [],
    bandwidth: number[] = [];
  x.forEach((at, i) => {
    const hour = new Date(at).getUTCHours() + new Date(at).getUTCMinutes() / 60;
    const daily = 0.55 + 0.45 * Math.sin(((hour - 9) / 24) * Math.PI * 2);
    const spike = i > n * 0.62 && i < n * 0.68 ? 1.8 : 1;
    const r = Math.round((900 + 1400 * daily) * spike * (0.88 + rand() * 0.24));
    requests.push(r);
    const e = Math.round(r * (spike > 1 ? 0.035 : 0.004) * (0.4 + rand()));
    errors.push(e);
    client.push(Math.round(r * 0.03 * (0.5 + rand())));
    const base = 42 + 30 * daily + (spike > 1 ? 70 : 0);
    p50.push(Math.round(base * (0.9 + rand() * 0.2)));
    p95.push(Math.round(base * 2.6 * (0.9 + rand() * 0.25)));
    p99.push(Math.round(base * 4.4 * (0.85 + rand() * 0.35)));
    bandwidth.push(Math.round(r * 18_400 * (0.9 + rand() * 0.2)));
  });
  // The open bucket is still counting.
  requests[n - 1] = Math.round(requests[n - 1] * 0.38);
  errors[n - 1] = Math.round(errors[n - 1] * 0.38);
  client[n - 1] = Math.round(client[n - 1] * 0.38);
  bandwidth[n - 1] = Math.round(bandwidth[n - 1] * 0.38);
  const success = requests.map((r, i) => r - errors[i] - client[i]);
  return { x, requests, success, errors, client, p50, p95, p99, bandwidth };
}

export type DeployState = "ready" | "error" | "canceled" | "building";

export interface Deploy {
  id: string;
  at: number;
  state: DeployState;
  buildMs: number;
  branch: string;
  commit: string;
  message: string;
}

const messages = [
  "Fix cache key for preview builds",
  "Bump go to 1.25.4",
  "Add canary weight to router",
  "Stream build logs over SSE",
  "Tighten CSP for dashboard",
  "Retry registry pulls on 502",
  "Move env groups to Postgres",
  "Split web bundles per route",
  "Rate limit login attempts",
  "Render maintenance page from template",
];

export function deploys(count = 36): Deploy[] {
  const rand = rng(42);
  return Array.from({ length: count }, (_, i) => {
    const roll = rand();
    const state: DeployState =
      i === count - 1
        ? "ready"
        : roll < 0.08
          ? "error"
          : roll < 0.12
            ? "canceled"
            : "ready";
    const base = i > 22 ? 48_000 : 71_000; // a build cache landed mid-way
    return {
      id: `dpl_${Math.floor(rand() * 0xffffff)
        .toString(16)
        .padStart(6, "0")}`,
      at: NOW - (count - 1 - i) * 5.3 * HOUR,
      state,
      buildMs: Math.round(
        state === "canceled"
          ? base * 0.35
          : base * (0.8 + rand() * 0.45) * (state === "error" ? 0.6 : 1),
      ),
      branch: rand() < 0.75 ? "main" : "feat/canary",
      commit: Math.floor(rand() * 0xfffffff)
        .toString(16)
        .padStart(7, "0"),
      message: messages[Math.floor(rand() * messages.length)],
    };
  });
}

export function resources(n = 48) {
  const rand = rng(3);
  let cpu = 22,
    mem = 380;
  const cpuSeries: number[] = [],
    memSeries: number[] = [];
  for (let i = 0; i < n; i++) {
    cpu = Math.max(4, Math.min(96, cpu + (rand() - 0.48) * 9));
    mem = Math.max(200, Math.min(900, mem + (rand() - 0.45) * 26));
    cpuSeries.push(+cpu.toFixed(1));
    memSeries.push(Math.round(mem));
  }
  return { cpu: cpuSeries, memory: memSeries };
}
