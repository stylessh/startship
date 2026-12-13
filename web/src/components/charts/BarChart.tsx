import { useCallback, type ReactNode } from "react";
import {
  ChartTable,
  ChartTooltip,
  tickWidth,
  useActiveIndex,
  useSize,
} from "./core";
import type { ChartReference } from "./TimeSeriesChart";
import {
  formatCompact,
  linear,
  niceScale,
  seriesColor,
  tickIndices,
} from "./scale";

export interface BarStack {
  key: string;
  label: string;
  values: number[];
  color?: string;
  /** Per-bar color, e.g. build duration tinted by the deploy's outcome. */
  colorAt?: (index: number) => string;
}

export interface BarChartProps {
  /** One label per column (deploy id, time bucket…). */
  categories: string[];
  /** Stacked bottom-up in order. A single stack is a plain bar chart. */
  stacks: BarStack[];
  label: string;
  height?: number;
  format?: (value: number) => string;
  formatTick?: (value: number) => string;
  /** Axis label for a column; return "" to skip. Defaults to ~5 evenly spaced labels. */
  formatCategory?: (category: string, index: number) => string;
  /** Tooltip heading for a column. */
  formatTitle?: (category: string, index: number) => ReactNode;
  /** Extra tooltip line for a column, e.g. commit message. */
  tooltipFoot?: (index: number) => ReactNode;
  references?: ChartReference[];
  /** Draw a faint full-height track behind each column. */
  track?: boolean;
  yTicks?: number;
  hideYAxis?: boolean;
  onSelect?: (index: number) => void;
  empty?: ReactNode;
  className?: string;
}

const PAD_TOP = 8;
const X_AXIS = 22;
const GAP = 2;

/**
 * Column chart for counts per bucket and per-deploy measurements. Stacks
 * keep a 2px surface gap between segments; only the top segment is rounded,
 * anchored square to the baseline.
 */
export function BarChart({
  categories,
  stacks,
  label,
  height = 200,
  format = formatCompact,
  formatTick = formatCompact,
  formatCategory,
  formatTitle = (c) => c,
  tooltipFoot,
  references = [],
  track = false,
  yTicks = 3,
  hideYAxis,
  onSelect,
  empty = "No data in this range",
  className,
}: BarChartProps) {
  const [ref, size] = useSize<HTMLDivElement>();
  const n = categories.length;
  const totals = categories.map((_, i) =>
    stacks.reduce((sum, s) => sum + Math.max(0, s.values[i] ?? 0), 0),
  );
  const peak = Math.max(0, ...totals, ...references.map((r) => r.value));
  const scale = niceScale(0, peak || 1, yTicks);
  const noYAxis = hideYAxis || !peak;
  const gutter = noYAxis
    ? 0
    : Math.ceil(Math.max(...scale.ticks.map((t) => tickWidth(formatTick(t))))) +
      10;
  const plotH = Math.max(0, height - PAD_TOP - X_AXIS);
  const plotW = Math.max(0, size.width - gutter);
  const band = n ? plotW / n : 0;
  const barW = Math.max(1, Math.min(band - Math.max(GAP, band * 0.4), 18));
  const sy = linear([0, scale.max], [PAD_TOP + plotH, PAD_TOP]);
  const cx = useCallback(
    (i: number) => gutter + band * (i + 0.5),
    [gutter, band],
  );
  const { active, handlers } = useActiveIndex(n, cx);
  const colors = stacks.map((s, i) => s.color ?? seriesColor(i));
  const labelAt =
    formatCategory ??
    ((c: string, i: number) =>
      tickIndices(n, Math.max(2, Math.floor(plotW / 90))).includes(i) ? c : "");
  const radius = Math.min(3, barW / 2);

  return (
    <div
      className={`chart${className ? ` ${className}` : ""}`}
      role="figure"
      aria-label={label}
      tabIndex={n ? 0 : -1}
      data-active={active ?? undefined}
      style={{ height, cursor: onSelect ? "pointer" : undefined }}
      onClick={() => active != null && onSelect?.(active)}
      {...handlers}
      onKeyDown={(e) => {
        if (e.key === "Enter" && active != null) onSelect?.(active);
        else handlers.onKeyDown(e);
      }}
    >
      <div className="chart-plot" ref={ref} aria-hidden="true">
        {size.width > 0 && (
          <svg width={size.width} height={height}>
            <g className="chart-grid">
              {scale.ticks.map((t) => (
                <line
                  key={t}
                  className={t === 0 ? undefined : "dashed"}
                  x1={gutter}
                  x2={gutter + plotW}
                  y1={Math.round(sy(t)) + 0.5}
                  y2={Math.round(sy(t)) + 0.5}
                />
              ))}
            </g>
            {!noYAxis &&
              scale.ticks.map((t) => (
                <text
                  key={t}
                  className="chart-tick"
                  x={gutter - 10}
                  y={sy(t)}
                  dy="0.32em"
                  textAnchor="end"
                >
                  {formatTick(t)}
                </text>
              ))}
            {categories.map((c, i) => {
              const text = labelAt(c, i);
              return text ? (
                <text
                  key={i}
                  className="chart-tick"
                  x={cx(i)}
                  y={PAD_TOP + plotH + 16}
                  textAnchor="middle"
                >
                  {text}
                </text>
              ) : null;
            })}
            {categories.map((_, i) => {
              const x = cx(i) - barW / 2;
              let base = sy(0);
              const parts = stacks
                .map((s, k) => ({ s, k, v: Math.max(0, s.values[i] ?? 0) }))
                .filter((p) => p.v > 0);
              return (
                <g
                  key={i}
                  className="chart-bar"
                  data-active={active === i || undefined}
                >
                  {track && (
                    <rect
                      x={x}
                      y={PAD_TOP}
                      width={barW}
                      height={plotH}
                      rx={radius}
                      fill="var(--chart-track)"
                    />
                  )}
                  {parts.map((p, j) => {
                    const h = Math.max(1, sy(0) - sy(p.v));
                    const top = j === parts.length - 1;
                    const gap = j ? GAP : 0;
                    const y = base - h;
                    const height = Math.max(1, h - gap);
                    base = y;
                    const fill = p.s.colorAt?.(i) ?? colors[p.k];
                    return top ? (
                      <path
                        key={p.s.key}
                        d={topRounded(x, y, barW, height, radius)}
                        fill={fill}
                      />
                    ) : (
                      <rect
                        key={p.s.key}
                        x={x}
                        y={y}
                        width={barW}
                        height={height}
                        fill={fill}
                      />
                    );
                  })}
                </g>
              );
            })}
            {references.map((r) => (
              <g className="chart-reference" key={r.label}>
                <line
                  x1={gutter}
                  x2={gutter + plotW}
                  y1={Math.round(sy(r.value)) + 0.5}
                  y2={Math.round(sy(r.value)) + 0.5}
                />
                <text x={gutter + plotW} y={sy(r.value) - 5} textAnchor="end">
                  {r.label}
                </text>
              </g>
            ))}
          </svg>
        )}
        {!peak && <div className="chart-empty">{empty}</div>}
        {active != null && size.width > 0 && (
          <ChartTooltip
            x={cx(active) + barW / 2 - 6}
            width={size.width}
            title={formatTitle(categories[active], active)}
            rows={stacks
              .map((s, k) => ({
                key: s.key,
                label: s.label,
                value: format(s.values[active] ?? 0),
                color: s.colorAt?.(active) ?? colors[k],
              }))
              .reverse()}
            foot={tooltipFoot?.(active)}
          />
        )}
      </div>
      <ChartTable
        caption={label}
        columns={["", ...stacks.map((s) => s.label)]}
        rows={categories.map((c, i) => [
          c,
          ...stacks.map((s) => format(s.values[i] ?? 0)),
        ])}
      />
    </div>
  );
}

/** A rect with only its top corners rounded. */
function topRounded(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}
