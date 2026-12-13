import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../style.css";
import "./preview.css";
import {
  BarChart,
  ChartLegend,
  Meter,
  MetricTabs,
  StatusTracker,
  StatWidget,
  TimeSeriesChart,
  formatBytes,
  formatCompact,
  formatDuration,
  formatPercent,
  type ChartMarker,
  type TrackerTone,
} from "../components/charts";
import { NOW, deploys, resources, traffic } from "./data";

const toneOf: Record<string, TrackerTone> = {
  ready: "success",
  error: "error",
  canceled: "neutral",
  building: "warning",
};
const deployFill: Record<string, string> = {
  ready: "var(--chart-primary)",
  error: "var(--chart-error)",
  canceled: "var(--chart-muted)",
  building: "var(--chart-warning)",
};
const when = (at: number) =>
  new Date(at).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "UTC",
  });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

function Panel({
  title,
  meta,
  action,
  children,
  flush,
}: {
  title: string;
  meta?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <section className={`pv-panel${flush ? " flush" : ""}`}>
      <header>
        <div>
          <h2>{title}</h2>
          {meta && <span>{meta}</span>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Preview() {
  const t = useMemo(() => traffic(), []);
  const d = useMemo(() => deploys(), []);
  const res = useMemo(() => resources(), []);
  const [metric, setMetric] = useState("requests");
  const [theme, setTheme] = useState(
    document.documentElement.dataset.theme ?? "dark",
  );
  const [accent, setAccent] = useState("green");
  const [selected, setSelected] = useState(d.length - 1);

  const markers: ChartMarker[] = d
    .filter((x) => x.at >= t.x[0])
    .map((x) => ({
      at: x.at,
      label: `${x.id} · ${x.state === "ready" ? "Promoted" : x.state}`,
      tone:
        x.state === "ready"
          ? "success"
          : x.state === "error"
            ? "error"
            : "neutral",
    }));
  const partialFrom = t.x.length - 1;
  const totalReq = sum(t.requests),
    totalErr = sum(t.errors);
  const errorRate = t.requests.map((r, i) => (r ? (t.errors[i] / r) * 100 : 0));
  const builds = d.map((x) => x.buildMs);
  const p50Build = median(builds.filter((_, i) => d[i].state === "ready"));
  const current = d[selected];

  const metrics = {
    requests: {
      series: [
        {
          key: "r",
          label: "Requests",
          values: t.requests,
          area: true,
          color: "var(--chart-primary)",
        },
      ],
      format: (v: number) => v.toLocaleString(),
      tick: formatCompact,
    },
    errors: {
      series: [
        {
          key: "e",
          label: "Error rate",
          values: errorRate,
          area: true,
          color: "var(--chart-error)",
        },
      ],
      format: (v: number) => formatPercent(v, 2),
      tick: (v: number) => `${v}%`,
    },
    latency: {
      series: [
        {
          key: "p95",
          label: "P95",
          values: t.p95,
          area: true,
          color: "var(--chart-primary)",
        },
      ],
      format: (v: number) => `${v} ms`,
      tick: (v: number) => `${v}ms`,
    },
    bandwidth: {
      series: [
        {
          key: "b",
          label: "Bandwidth",
          values: t.bandwidth,
          area: true,
          color: "var(--chart-primary)",
        },
      ],
      format: formatBytes,
      tick: formatBytes,
    },
  } as const;
  const m = metrics[metric as keyof typeof metrics];

  const applyTheme = (next: string) => {
    document.documentElement.dataset.theme = next;
    setTheme(next);
  };
  const applyAccent = (next: string) => {
    document.documentElement.dataset.accent = next;
    setAccent(next);
  };

  return (
    <div className="pv">
      <header className="pv-top">
        <div>
          <span className="pv-eyebrow">startship / charts</span>
          <h1>Deployment charts</h1>
        </div>
        <div className="pv-controls">
          <div className="pv-seg" role="group" aria-label="Theme">
            {["dark", "light"].map((x) => (
              <button
                key={x}
                aria-pressed={theme === x}
                onClick={() => applyTheme(x)}
              >
                {x}
              </button>
            ))}
          </div>
          <div className="pv-seg" role="group" aria-label="Accent">
            {["green", "blue", "violet", "orange"].map((x) => (
              <button
                key={x}
                aria-pressed={accent === x}
                onClick={() => applyAccent(x)}
              >
                <i style={{ background: `var(--accent-${x})` }} />
                {x}
              </button>
            ))}
          </div>
        </div>
      </header>

      <Panel
        title="Deployments"
        meta={`Last ${d.length} · ${d.filter((x) => x.state === "ready").length} ready · ${d.filter((x) => x.state === "error").length} failed`}
      >
        <StatusTracker
          label="Deployment outcomes, oldest to newest"
          cells={d.map((x) => ({
            key: x.id,
            tone: toneOf[x.state],
            title: `${x.id} · ${when(x.at)}`,
            detail: `${x.branch} · ${formatDuration(x.buildMs)}`,
          }))}
        />
      </Panel>

      <div className="pv-widgets">
        <StatWidget
          label="Requests"
          action={<span className="pv-range">24h</span>}
          value={formatCompact(totalReq)}
          delta={{ value: 0.12 }}
          trend={t.requests}
          foot="vs. previous 24h"
        />
        <StatWidget
          label="Error rate"
          action={<span className="pv-range">24h</span>}
          value={formatPercent((totalErr / totalReq) * 100, 2)}
          delta={{ value: 0.48, goodWhen: "down" }}
          trend={errorRate}
          trendColor="var(--chart-error)"
          foot={`${totalErr.toLocaleString()} server errors`}
        />
        <StatWidget
          label="P95 latency"
          action={<span className="pv-range">24h</span>}
          value={median(t.p95)}
          unit="ms"
          delta={{ value: -0.06, goodWhen: "down" }}
          trend={t.p95}
          foot={`p50 ${median(t.p50)} ms · p99 ${median(t.p99)} ms`}
        />
        <StatWidget
          label="Build time"
          action={<span className="pv-range">p50</span>}
          value={formatDuration(p50Build)}
          delta={{ value: -0.31, goodWhen: "down" }}
          trend={builds.slice(-16)}
          foot="Build cache enabled 5 days ago"
        />
      </div>

      <Panel
        title="Traffic"
        meta="Production · last 24 hours · 15m buckets"
        flush
      >
        <MetricTabs
          label="Traffic metric"
          value={metric}
          onChange={setMetric}
          tabs={[
            {
              key: "requests",
              label: "Requests",
              value: formatCompact(totalReq),
              delta: { value: 0.12 },
            },
            {
              key: "errors",
              label: "Error rate",
              value: formatPercent((totalErr / totalReq) * 100, 2),
              delta: { value: 0.48, goodWhen: "down" },
            },
            {
              key: "latency",
              label: "P95 latency",
              value: median(t.p95),
              unit: "ms",
            },
            {
              key: "bandwidth",
              label: "Bandwidth",
              value: formatBytes(sum(t.bandwidth)),
            },
          ]}
        />
        <div className="pv-chart">
          <TimeSeriesChart
            key={metric}
            label={`${m.series[0].label}, last 24 hours`}
            x={t.x}
            series={[...m.series]}
            format={m.format}
            formatTick={m.tick}
            formatTitle={when}
            partialFrom={partialFrom}
            markers={markers}
            now={NOW}
            height={240}
          />
        </div>
      </Panel>

      <div className="pv-grid">
        <Panel
          title="Requests by status"
          meta="Hourly"
          action={
            <ChartLegend
              items={[
                { key: "2", label: "2xx", color: "var(--chart-primary)" },
                { key: "4", label: "4xx", color: "var(--chart-warning)" },
                { key: "5", label: "5xx", color: "var(--chart-error)" },
              ]}
            />
          }
        >
          {(() => {
            const hourly = (xs: number[]) =>
              Array.from({ length: 24 }, (_, h) =>
                sum(xs.slice(h * 4, h * 4 + 4)),
              );
            const hx = Array.from({ length: 24 }, (_, h) => t.x[h * 4]);
            return (
              <BarChart
                label="Requests by status class, hourly"
                categories={hx.map((at) => new Date(at).toISOString())}
                formatCategory={(c, i) =>
                  i % 6 === 0
                    ? `${new Date(c).getUTCHours().toString().padStart(2, "0")}:00`
                    : ""
                }
                formatTitle={(c) => when(Date.parse(c))}
                stacks={[
                  {
                    key: "2xx",
                    label: "2xx",
                    values: hourly(t.success),
                    color: "var(--chart-primary)",
                  },
                  {
                    key: "4xx",
                    label: "4xx",
                    values: hourly(t.client),
                    color: "var(--chart-warning)",
                  },
                  {
                    key: "5xx",
                    label: "5xx",
                    values: hourly(t.errors),
                    color: "var(--chart-error)",
                  },
                ]}
                format={(v) => v.toLocaleString()}
                height={200}
              />
            );
          })()}
        </Panel>

        <Panel
          title="Latency"
          meta="Percentiles"
          action={
            <ChartLegend
              items={[
                {
                  key: "p50",
                  label: "p50",
                  color: "var(--chart-1)",
                  shape: "line",
                },
                {
                  key: "p95",
                  label: "p95",
                  color: "var(--chart-2)",
                  shape: "line",
                },
                {
                  key: "p99",
                  label: "p99",
                  color: "var(--chart-3)",
                  shape: "line",
                },
              ]}
            />
          }
        >
          <TimeSeriesChart
            label="Response time percentiles, last 24 hours"
            x={t.x}
            series={[
              { key: "p50", label: "p50", values: t.p50 },
              { key: "p95", label: "p95", values: t.p95 },
              { key: "p99", label: "p99", values: t.p99 },
            ]}
            format={(v) => `${v} ms`}
            formatTick={(v) => `${v}ms`}
            formatTitle={when}
            references={[{ value: 400, label: "SLO 400ms" }]}
            now={NOW}
            height={200}
          />
        </Panel>
      </div>

      <div className="pv-grid wide-left">
        <Panel
          title="Build duration"
          meta={`Per deployment · click a bar to inspect`}
          action={
            <ChartLegend
              items={[
                { key: "r", label: "Ready", color: "var(--chart-primary)" },
                { key: "e", label: "Failed", color: "var(--chart-error)" },
                { key: "c", label: "Canceled", color: "var(--chart-muted)" },
              ]}
            />
          }
        >
          <BarChart
            label="Build duration per deployment"
            categories={d.map((x) => x.id)}
            formatCategory={(_, i) =>
              i % 7 === 0 ? when(d[i].at).split(",")[0] : ""
            }
            formatTitle={(c, i) => `${c} · ${when(d[i].at)}`}
            stacks={[
              {
                key: "build",
                label: "Build",
                values: builds,
                colorAt: (i) => deployFill[d[i].state],
              },
            ]}
            tooltipFoot={(i) => `${d[i].commit} ${d[i].message}`}
            references={[
              { value: p50Build, label: `p50 ${formatDuration(p50Build)}` },
            ]}
            format={formatDuration}
            formatTick={formatDuration}
            onSelect={setSelected}
            height={200}
          />
          <div className="pv-selected">
            <span className={`pv-dot ${current.state}`} />
            <code>{current.id}</code>
            <span>{current.branch}</span>
            <code>{current.commit}</code>
            <span className="pv-msg">{current.message}</span>
            <strong>{formatDuration(current.buildMs)}</strong>
          </div>
        </Panel>

        <Panel title="Resources" meta="3 replicas · last 4h">
          <div className="pv-resources">
            <Meter
              label="CPU"
              value={res.cpu.at(-1)!}
              max={100}
              format={(v) => `${Math.round(v)}%`}
            />
            <TimeSeriesChart
              label="CPU usage"
              x={res.cpu.map(
                (_, i) => NOW - (res.cpu.length - 1 - i) * 300_000,
              )}
              series={[
                {
                  key: "cpu",
                  label: "CPU",
                  values: res.cpu,
                  area: true,
                  color: "var(--chart-1)",
                },
              ]}
              format={(v) => `${v.toFixed(1)}%`}
              formatTick={(v) => `${v}%`}
              formatTitle={when}
              now={NOW}
              hideXAxis
              hideYAxis
              yTicks={2}
              height={64}
            />
            <Meter
              label="Memory"
              value={res.memory.at(-1)! * 1048576}
              max={1024 * 1048576}
              format={formatBytes}
            />
            <TimeSeriesChart
              label="Memory usage"
              x={res.memory.map(
                (_, i) => NOW - (res.memory.length - 1 - i) * 300_000,
              )}
              series={[
                {
                  key: "mem",
                  label: "Memory",
                  values: res.memory.map((v) => v * 1048576),
                  area: true,
                  color: "var(--chart-5)",
                },
              ]}
              format={formatBytes}
              formatTick={formatBytes}
              formatTitle={when}
              now={NOW}
              hideXAxis
              hideYAxis
              yTicks={2}
              height={64}
            />
            <Meter
              label="Disk"
              value={7.6 * 1073741824}
              max={8 * 1073741824}
              format={formatBytes}
            />
          </div>
        </Panel>
      </div>

      <div className="pv-grid">
        <Panel title="Empty state" meta="No traffic yet">
          <TimeSeriesChart
            label="Requests, no data"
            x={t.x}
            series={[
              { key: "r", label: "Requests", values: t.x.map(() => null) },
            ]}
            empty="No requests in this range"
            now={NOW}
            height={140}
          />
        </Panel>
        <Panel title="Gaps" meta="Container was stopped for 3 hours">
          <TimeSeriesChart
            label="Requests with a gap"
            x={t.x}
            series={[
              {
                key: "r",
                label: "Requests",
                values: t.requests.map((v, i) => (i > 40 && i < 53 ? null : v)),
                area: true,
                color: "var(--chart-primary)",
              },
            ]}
            formatTitle={when}
            now={NOW}
            height={140}
          />
        </Panel>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
