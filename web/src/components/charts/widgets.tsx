import { useId, useState, type ReactNode } from "react";
import { ChartTooltip, useSize } from "./core";
import { monotonePath } from "./scale";

/* ---------------------------------------------------------------- Sparkline */

export interface SparklineProps {
  values: (number | null)[];
  width?: number;
  height?: number;
  color?: string;
  area?: boolean;
  /** Accessible description; decorative without one. */
  label?: string;
  /** Draw the last value as a dot (live metrics). */
  dot?: boolean;
}

/** Fixed-size inline trend glyph. No axes or tooltip: it lives beside a number. */
export function Sparkline({
  values,
  width = 96,
  height = 28,
  color = "var(--chart-primary)",
  area = true,
  label,
  dot = false,
}: SparklineProps) {
  const id = useId().replace(/:/g, "");
  const nums = values.map((v) => v ?? 0);
  const min = Math.min(0, ...nums),
    max = Math.max(...nums);
  const pad = 2;
  const step = nums.length > 1 ? (width - pad * 2) / (nums.length - 1) : 0;
  const pts = nums.map(
    (v, i) =>
      [
        pad + i * step,
        max === min
          ? height / 2
          : pad + (height - pad * 2) * (1 - (v - min) / (max - min)),
      ] as [number, number],
  );
  const d = monotonePath(pts);
  const last = pts.at(-1);
  return (
    <svg
      className="sparkline"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {pts.length < 2 ? (
        <line
          x1={pad}
          x2={width - pad}
          y1={height / 2}
          y2={height / 2}
          stroke="var(--chart-track)"
          strokeWidth={1.5}
        />
      ) : (
        <>
          {area && (
            <>
              <defs>
                <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={color}
                    style={{ stopOpacity: "var(--chart-area-opacity)" }}
                  />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <path
                d={`${d}L${pts.at(-1)![0]},${height}L${pts[0][0]},${height}Z`}
                fill={`url(#${id})`}
              />
            </>
          )}
          <path className="chart-line" d={d} stroke={color} />
          {dot && last && (
            <circle
              className="chart-dot"
              cx={last[0]}
              cy={last[1]}
              r={3}
              fill={color}
            />
          )}
        </>
      )}
    </svg>
  );
}

/* -------------------------------------------------------------------- Delta */

export interface DeltaProps {
  /** Relative change, e.g. 0.12 for +12%. */
  value: number;
  /** Whether a rise is good (requests) or bad (errors, latency). */
  goodWhen?: "up" | "down";
}

export function Delta({ value, goodWhen = "up" }: DeltaProps) {
  const flat = Math.abs(value) < 0.005;
  const good = flat ? null : value > 0 === (goodWhen === "up");
  return (
    <span
      className={`delta${good === null ? "" : good ? " good" : " bad"}`}
      aria-label={`${value > 0 ? "up" : value < 0 ? "down" : "flat"} ${Math.abs(value * 100).toFixed(0)} percent`}
    >
      {flat ? "±" : value > 0 ? "↑" : "↓"}
      {Math.abs(value * 100).toFixed(0)}%
    </span>
  );
}

/* --------------------------------------------------------------- MetricTabs */

export interface MetricTab {
  key: string;
  label: string;
  value: ReactNode;
  unit?: string;
  delta?: DeltaProps;
}

/**
 * Vercel-analytics style header: each metric is a tab with its headline
 * number; the selected one drives the chart below.
 */
export function MetricTabs({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: MetricTab[];
  value: string;
  onChange: (key: string) => void;
  label: string;
}) {
  return (
    <div className="metric-tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, i) => (
        <button
          key={tab.key}
          type="button"
          role="tab"
          className="metric-tab"
          aria-selected={tab.key === value}
          tabIndex={tab.key === value ? 0 : -1}
          onClick={() => onChange(tab.key)}
          onKeyDown={(e) => {
            const step =
              e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const next = tabs[(i + step + tabs.length) % tabs.length];
            onChange(next.key);
            (
              e.currentTarget.parentElement?.children[
                tabs.indexOf(next)
              ] as HTMLElement
            )?.focus();
          }}
        >
          <span className="metric-tab-label">{tab.label}</span>
          <span className="metric-tab-value">
            {tab.value}
            {tab.unit && <small>{tab.unit}</small>}
            {tab.delta && <Delta {...tab.delta} />}
          </span>
        </button>
      ))}
    </div>
  );
}

/* --------------------------------------------------------------- StatWidget */

export interface StatWidgetProps {
  label: ReactNode;
  value: ReactNode;
  unit?: string;
  delta?: DeltaProps;
  /** Top-right slot: link, range, live dot. */
  action?: ReactNode;
  trend?: (number | null)[];
  trendColor?: string;
  foot?: ReactNode;
  children?: ReactNode;
}

/** Compact card: label, headline number, optional delta and sparkline. */
export function StatWidget({
  label,
  value,
  unit,
  delta,
  action,
  trend,
  trendColor,
  foot,
  children,
}: StatWidgetProps) {
  return (
    <section className="stat-widget">
      <div className="stat-widget-head">
        <span>{label}</span>
        {action}
      </div>
      <div className="stat-widget-row">
        <div className="stat-widget-value">
          {value}
          {unit && <small>{unit}</small>}
          {delta && <Delta {...delta} />}
        </div>
        {trend && <Sparkline values={trend} color={trendColor} />}
      </div>
      {children}
      {foot && <div className="stat-widget-foot">{foot}</div>}
    </section>
  );
}

/* ------------------------------------------------------------ StatusTracker */

export type TrackerTone = "success" | "warning" | "error" | "neutral" | "empty";

export interface TrackerCell {
  key: string;
  tone: TrackerTone;
  /** Tooltip title, e.g. deploy id and time. */
  title: ReactNode;
  /** Tooltip status line. */
  detail?: ReactNode;
}

const toneLabel: Record<TrackerTone, string> = {
  success: "Ready",
  warning: "Degraded",
  error: "Failed",
  neutral: "Canceled",
  empty: "No data",
};
const toneColor: Record<TrackerTone, string> = {
  success: "var(--chart-success)",
  warning: "var(--chart-warning)",
  error: "var(--chart-error)",
  neutral: "var(--chart-muted)",
  empty: "var(--chart-track)",
};

/** One cell per deploy or interval, colored by outcome; hover for details. */
export function StatusTracker({
  cells,
  label,
  height = 24,
}: {
  cells: TrackerCell[];
  label: string;
  height?: number;
}) {
  const [ref, size] = useSize<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const width = size.width / Math.max(1, cells.length);
  return (
    <div
      className="chart"
      role="figure"
      aria-label={label}
      tabIndex={0}
      onKeyDown={(e) => {
        const last = cells.length - 1;
        if (e.key === "ArrowRight")
          setActive((a) => Math.min(last, (a ?? -1) + 1));
        else if (e.key === "ArrowLeft")
          setActive((a) => Math.max(0, (a ?? cells.length) - 1));
        else if (e.key === "Escape") setActive(null);
        else return;
        e.preventDefault();
      }}
      onBlur={() => setActive(null)}
    >
      <div
        ref={ref}
        className="tracker"
        style={{ height }}
        data-active={active ?? undefined}
        onPointerLeave={() => setActive(null)}
        aria-hidden="true"
      >
        {cells.map((cell, i) => (
          <span
            key={cell.key}
            className="tracker-cell"
            data-tone={cell.tone}
            data-active={active === i || undefined}
            onPointerEnter={() => setActive(i)}
          />
        ))}
      </div>
      {active != null && (
        <ChartTooltip
          x={width * (active + 0.5)}
          width={size.width}
          top={height + 6}
          title={cells[active].title}
          rows={[
            {
              key: "s",
              label: cells[active].detail ?? toneLabel[cells[active].tone],
              value: toneLabel[cells[active].tone],
              color: toneColor[cells[active].tone],
            },
          ]}
        />
      )}
      <ul className="chart-sr">
        {cells.map((c) => (
          <li key={c.key}>
            {typeof c.title === "string" ? c.title : c.key}: {toneLabel[c.tone]}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------------------------------------------------- Meter */

/** Usage against a limit, with an optional warning threshold tick. */
export function Meter({
  label,
  value,
  max,
  format = (v) => `${Math.round(v)}`,
  warnAt = 0.75,
  errorAt = 0.9,
}: {
  label: ReactNode;
  value: number;
  max: number;
  format?: (v: number) => string;
  warnAt?: number;
  errorAt?: number;
}) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0;
  const tone =
    ratio >= errorAt ? "error" : ratio >= warnAt ? "warning" : undefined;
  return (
    <div className="meter" data-tone={tone}>
      <div className="meter-head">
        <span>{label}</span>
        <span>
          <strong>{format(value)}</strong> / {format(max)}
        </span>
      </div>
      <div
        className="meter-track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${format(value)} of ${format(max)}`}
      >
        <div className="meter-fill" style={{ width: `${ratio * 100}%` }} />
        <span
          className="meter-threshold"
          style={{ left: `${warnAt * 100}%` }}
        />
      </div>
    </div>
  );
}
