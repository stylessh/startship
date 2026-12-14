/** Rounds a range out to even steps (1, 2, 2.5 or 5 × 10ⁿ) so ticks read 0, 25, 50, 75. */
export function niceScale(min: number, max: number, count = 4) {
  if (!(max > min)) max = min + 1;
  const raw = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].find((f) => raw / power <= f) ?? 10) * power;
  const low = Math.floor(min / step) * step;
  const high = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = low; v <= high + step / 2; v += step) ticks.push(+v.toFixed(10));
  return { min: low, max: high, ticks };
}

export const linear =
  (domain: [number, number], range: [number, number]) => (value: number) =>
    domain[1] === domain[0]
      ? (range[0] + range[1]) / 2
      : range[0] +
        ((value - domain[0]) / (domain[1] - domain[0])) * (range[1] - range[0]);

type Point = [number, number];

/**
 * Monotone cubic path (Fritsch–Carlson). Curves stay inside the data: no
 * overshoot below zero or above a peak, which a plain Catmull-Rom would add.
 */
export function monotonePath(points: Point[]) {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  if (n === 2)
    return `M${points[0][0]},${points[0][1]}L${points[1][0]},${points[1][1]}`;
  const dx: number[] = [],
    slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0];
    slope[i] = dx[i] ? (points[i + 1][1] - points[i][1]) / dx[i] : 0;
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    const a = slope[i - 1],
      b = slope[i];
    tangent[i] =
      a * b <= 0
        ? 0
        : (3 * (dx[i - 1] + dx[i])) /
          ((2 * dx[i] + dx[i - 1]) / a + (dx[i] + 2 * dx[i - 1]) / b);
  }
  tangent[n - 1] = slope[n - 2];
  let d = `M${r(points[0][0])},${r(points[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i],
      [x1, y1] = points[i + 1],
      h = dx[i] / 3;
    d += `C${r(x0 + h)},${r(y0 + tangent[i] * h)} ${r(x1 - h)},${r(y1 - tangent[i + 1] * h)} ${r(x1)},${r(y1)}`;
  }
  return d;
}

export function linePath(points: Point[]) {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${r(x)},${r(y)}`).join("");
}

const r = (n: number) => Math.round(n * 100) / 100;

/** Splits a series into runs of present values, so gaps stay gaps. */
export function segments<T>(
  values: (T | null | undefined)[],
): { start: number; values: T[] }[] {
  const runs: { start: number; values: T[] }[] = [];
  let current: { start: number; values: T[] } | null = null;
  values.forEach((value, i) => {
    if (value === null || value === undefined) {
      current = null;
      return;
    }
    if (!current) {
      current = { start: i, values: [] };
      runs.push(current);
    }
    current.values.push(value);
  });
  return runs;
}

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
export const formatCompact = (value: number) => compact.format(value);

export function formatDuration(ms: number) {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s < 10 ? s.toFixed(1) : Math.round(s)}s`;
  const m = Math.floor(s / 60),
    rest = Math.round(s % 60);
  return rest ? `${m}m ${rest}s` : `${m}m`;
}

export function formatBytes(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0,
    v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 && i ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

export const formatPercent = (value: number, digits = 1) =>
  `${value.toFixed(digits)}%`;

/** "12h ago", "Now" style relative axis labels like Vercel's observability charts. */
export function formatAgo(at: number, now: number) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return "Now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function formatClock(at: number) {
  return new Date(at).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

/** Picks ~`target` evenly spaced indices, always including the last. */
export function tickIndices(length: number, target: number) {
  if (length <= 0) return [];
  if (length <= target) return Array.from({ length }, (_, i) => i);
  const step = (length - 1) / (target - 1);
  return Array.from({ length: target }, (_, i) => Math.round(i * step));
}

export const seriesColor = (index: number) => `var(--chart-${(index % 5) + 1})`;
