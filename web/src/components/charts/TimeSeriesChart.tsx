import { useCallback, useId, useMemo, type ReactNode } from "react";
import {
  ChartTable,
  ChartTooltip,
  tickWidth,
  useActiveIndex,
  useSize,
} from "./core";
import {
  formatAgo,
  formatClock,
  formatCompact,
  linear,
  linePath,
  monotonePath,
  niceScale,
  segments,
  seriesColor,
  tickIndices,
} from "./scale";

export interface TimeSeries {
  key: string;
  label: string;
  values: (number | null)[];
  /** Any CSS color; defaults to the next categorical slot. */
  color?: string;
  /** Fill a fading area under the line. */
  area?: boolean;
}

export interface ChartMarker {
  at: number;
  label: string;
  tone?: "success" | "error" | "warning" | "neutral";
}

export interface ChartReference {
  value: number;
  label: string;
}

export interface TimeSeriesChartProps {
  /** Timestamps in ms, one per value. */
  x: number[];
  series: TimeSeries[];
  /** Accessible name; also the screen-reader table caption. */
  label: string;
  height?: number;
  format?: (value: number) => string;
  /** Short axis tick for a value. Defaults to compact numbers. */
  formatTick?: (value: number) => string;
  /** X axis style: relative ("12h ago … Now") or wall clock. */
  axis?: "ago" | "clock" | ((at: number) => string);
  /** Tooltip heading for a timestamp. */
  formatTitle?: (at: number) => string;
  /** Values from this index on are still filling in; drawn dashed. */
  partialFrom?: number;
  /** Vertical event pins, e.g. deployments. */
  markers?: ChartMarker[];
  references?: ChartReference[];
  curve?: "monotone" | "linear";
  /** Keep 0 in the y domain (counts) or fit to data (latency bands). */
  zero?: boolean;
  yTicks?: number;
  hideYAxis?: boolean;
  hideXAxis?: boolean;
  empty?: ReactNode;
  /** Pin "now" for relative labels (tests, previews). */
  now?: number;
  className?: string;
}

const markerTone = {
  success: "var(--chart-success)",
  error: "var(--chart-error)",
  warning: "var(--chart-warning)",
  neutral: "var(--chart-axis)",
};

const PAD_TOP = 8;
const X_AXIS = 22;

/**
 * Line and area chart over time. One y-axis, recessive grid, crosshair and
 * tooltip on hover or arrow keys, optional deploy markers and a dashed tail
 * for the bucket that is still open.
 */
export function TimeSeriesChart({
  x,
  series,
  label,
  height = 200,
  format = formatCompact,
  formatTick = formatCompact,
  axis = "ago",
  formatTitle,
  partialFrom,
  markers = [],
  references = [],
  curve = "monotone",
  zero = true,
  yTicks = 3,
  hideYAxis,
  hideXAxis,
  empty = "No data in this range",
  now,
  className,
}: TimeSeriesChartProps) {
  const id = useId().replace(/:/g, "");
  const [ref, size] = useSize<HTMLDivElement>();
  const colored = series.map((s, i) => ({
    ...s,
    color: s.color ?? seriesColor(i),
  }));

  const present = colored.flatMap((s) =>
    s.values.filter((v): v is number => v != null),
  );
  const refValues = references.map((r) => r.value);
  const dataMin = Math.min(...present, ...refValues),
    dataMax = Math.max(...present, ...refValues);
  const scale = present.length
    ? niceScale(zero ? Math.min(0, dataMin) : dataMin, dataMax, yTicks)
    : niceScale(0, 1, yTicks);

  const noYAxis = hideYAxis || !present.length;
  const gutter = noYAxis
    ? 0
    : Math.ceil(Math.max(...scale.ticks.map((t) => tickWidth(formatTick(t))))) +
      10;
  const plotH = Math.max(0, height - PAD_TOP - (hideXAxis ? 0 : X_AXIS));
  const plotW = Math.max(0, size.width - gutter);
  const t0 = x[0] ?? 0,
    t1 = x.at(-1) ?? 1;
  const end = now ?? t1;
  const sx = useMemo(
    () => linear([t0, t1], [gutter, gutter + plotW]),
    [t0, t1, gutter, plotW],
  );
  const sy = linear([scale.min, scale.max], [PAD_TOP + plotH, PAD_TOP]);
  const xAt = useCallback((i: number) => sx(x[i]), [sx, x]);
  const { active, handlers } = useActiveIndex(x.length, xAt);

  const tick =
    typeof axis === "function"
      ? axis
      : axis === "clock"
        ? formatClock
        : (at: number) => formatAgo(at, end);
  const title = formatTitle ?? ((at: number) => new Date(at).toLocaleString());
  const path = curve === "monotone" ? monotonePath : linePath;
  const xTicks = tickIndices(x.length, Math.max(2, Math.floor(plotW / 110)));
  const baseline = sy(Math.max(scale.min, 0));

  const drawn = colored.map((s) => {
    const solid =
      partialFrom == null
        ? s.values
        : s.values.map((v, i) => (i < partialFrom ? v : null));
    const runs = segments(
      solid.map((v, i) =>
        v == null ? null : ([sx(x[i]), sy(v)] as [number, number]),
      ),
    );
    const tail =
      partialFrom != null && partialFrom > 0
        ? s.values
            .slice(partialFrom - 1)
            .map((v, i) =>
              v == null
                ? null
                : ([sx(x[partialFrom - 1 + i]), sy(v)] as [number, number]),
            )
        : [];
    return { ...s, runs, tail: segments(tail) };
  });

  return (
    <div
      className={`chart${className ? ` ${className}` : ""}`}
      role="figure"
      aria-label={label}
      tabIndex={x.length ? 0 : -1}
      data-active={active ?? undefined}
      style={{ height }}
      {...handlers}
    >
      <div className="chart-plot" ref={ref} aria-hidden="true">
        {size.width > 0 && (
          <svg width={size.width} height={height}>
            <defs>
              {drawn
                .filter((s) => s.area)
                .map((s) => (
                  <linearGradient
                    key={s.key}
                    id={`${id}-${s.key}`}
                    x1="0"
                    x2="0"
                    y1="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={s.color}
                      style={{ stopOpacity: "var(--chart-area-opacity)" }}
                    />
                    <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                  </linearGradient>
                ))}
            </defs>
            <g className="chart-grid">
              {scale.ticks.map((t) => (
                <line
                  key={t}
                  className={t === scale.min ? undefined : "dashed"}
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
            {!hideXAxis &&
              xTicks.map((i, n) => (
                <text
                  key={i}
                  className="chart-tick"
                  x={sx(x[i])}
                  y={PAD_TOP + plotH + 16}
                  textAnchor={
                    n === 0
                      ? "start"
                      : n === xTicks.length - 1
                        ? "end"
                        : "middle"
                  }
                >
                  {tick(x[i])}
                </text>
              ))}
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
            {drawn.map((s) => (
              <g key={s.key}>
                {s.area &&
                  [...s.runs, ...s.tail].map((run) => {
                    const pts = run.values;
                    if (pts.length < 2) return null;
                    return (
                      <path
                        key={`a${run.start}${pts[0][0]}`}
                        d={`${path(pts)}L${pts.at(-1)![0]},${baseline}L${pts[0][0]},${baseline}Z`}
                        fill={`url(#${id}-${s.key})`}
                      />
                    );
                  })}
                {s.runs.map((run) => (
                  <path
                    key={run.start}
                    className="chart-line"
                    d={path(run.values)}
                    stroke={s.color}
                  />
                ))}
                {s.tail.map((run) => (
                  <path
                    key={`t${run.start}`}
                    className="chart-line partial"
                    d={path(run.values)}
                    stroke={s.color}
                  />
                ))}
              </g>
            ))}
            {markers
              .filter((m) => m.at >= t0 && m.at <= t1)
              .map((m) => (
                <g className="chart-marker" key={`${m.at}${m.label}`}>
                  <line
                    x1={Math.round(sx(m.at)) + 0.5}
                    x2={Math.round(sx(m.at)) + 0.5}
                    y1={PAD_TOP}
                    y2={PAD_TOP + plotH}
                  />
                  <circle
                    cx={sx(m.at)}
                    cy={PAD_TOP + plotH}
                    r={4}
                    fill={markerTone[m.tone ?? "neutral"]}
                  >
                    <title>{m.label}</title>
                  </circle>
                </g>
              ))}
            {active != null && (
              <g>
                <line
                  className="chart-crosshair"
                  x1={Math.round(sx(x[active])) + 0.5}
                  x2={Math.round(sx(x[active])) + 0.5}
                  y1={PAD_TOP}
                  y2={PAD_TOP + plotH}
                />
                {drawn.map((s) => {
                  const v = s.values[active];
                  return v == null ? null : (
                    <circle
                      key={s.key}
                      className="chart-dot"
                      cx={sx(x[active])}
                      cy={sy(v)}
                      r={4}
                      fill={s.color}
                    />
                  );
                })}
              </g>
            )}
          </svg>
        )}
        {!present.length && <div className="chart-empty">{empty}</div>}
        {active != null && size.width > 0 && (
          <ChartTooltip
            x={sx(x[active])}
            width={size.width}
            title={
              <>
                {title(x[active])}
                {partialFrom != null && active >= partialFrom
                  ? " · partial"
                  : ""}
              </>
            }
            rows={drawn.map((s) => ({
              key: s.key,
              label: s.label,
              value: s.values[active] == null ? "—" : format(s.values[active]!),
              color: s.color,
              shape: "line",
            }))}
            foot={(() => {
              const step = x.length > 1 ? (t1 - t0) / (x.length - 1) : 0;
              const hit = markers.filter(
                (m) => Math.abs(m.at - x[active]) <= step / 2,
              );
              return hit.length
                ? hit.map((m) => m.label).join(", ")
                : undefined;
            })()}
          />
        )}
      </div>
      <ChartTable
        caption={label}
        columns={["Time", ...colored.map((s) => s.label)]}
        rows={x.map((at, i) => [
          new Date(at).toISOString(),
          ...colored.map((s) =>
            s.values[i] == null ? "" : format(s.values[i]!),
          ),
        ])}
      />
    </div>
  );
}
