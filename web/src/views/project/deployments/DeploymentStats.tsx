import { useMemo } from "react";
import { Metric, Status, Widget, resolveStatus } from "../../../ds";
import {
  BarChart,
  StatusTracker,
  formatAgo,
  type TrackerTone,
} from "../../../components/charts";
import type { Release } from "../../../services/types";
import { shortId } from "./DeploymentHistory";

const DAY = 86_400_000;
const DAYS = 14;

/** Superseded releases went live before being replaced, so they count as successes. */
const succeeded = (s: string) =>
  ["ready", "running", "superseded", "succeeded", "sleeping"].includes(s);
const finished = (s: string) =>
  succeeded(s) || resolveStatus(s).kind === "error";

const tone = (status: string): TrackerTone => {
  if (succeeded(status)) return "success";
  const kind = resolveStatus(status).kind;
  return kind === "ready"
    ? "success"
    : kind === "error"
      ? "error"
      : kind === "canceled"
        ? "neutral"
        : "warning";
};

/** Widget row over the release history: cadence, outcomes, what's live. */
export function DeploymentStats({
  releases,
  activeRelease,
  activeStatus,
  running,
  total,
}: {
  releases: Release[];
  activeRelease?: Release;
  activeStatus?: string;
  running: number;
  total: number;
}) {
  const now = Date.now();
  const days = useMemo(() => {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const start = today.getTime() - (DAYS - 1) * DAY;
    const ok = new Array<number>(DAYS).fill(0);
    const bad = new Array<number>(DAYS).fill(0);
    for (const r of releases) {
      const i = Math.floor((Date.parse(r.created) - start) / DAY);
      if (i < 0 || i >= DAYS) continue;
      if (resolveStatus(r.status).kind === "error") bad[i]++;
      else ok[i]++;
    }
    const labels = Array.from({ length: DAYS }, (_, i) =>
      new Date(start + i * DAY).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      }),
    );
    return {
      ok,
      bad,
      labels,
      count: ok.reduce((a, b) => a + b, 0) + bad.reduce((a, b) => a + b, 0),
    };
  }, [releases, now]);

  const recent = releases.slice(0, 24).reverse();
  const done = recent.filter((r) => finished(r.status));
  const rate = done.length
    ? Math.round(
        (done.filter((r) => succeeded(r.status)).length / done.length) * 1000,
      ) / 10
    : undefined;
  const live = activeRelease && Date.parse(activeRelease.created);

  return (
    <div className="deploy-stats">
      <Widget title="Deployments" subtitle={`${DAYS}d`}>
        <Metric value={days.count} size="sm" />
        <BarChart
          label={`Deployments per day, last ${DAYS} days`}
          categories={days.labels}
          stacks={[
            {
              key: "ok",
              label: "Succeeded",
              values: days.ok,
              color: "var(--chart-1)",
            },
            {
              key: "failed",
              label: "Failed",
              values: days.bad,
              color: "var(--chart-error)",
            },
          ]}
          height={56}
          hideYAxis
          formatCategory={() => ""}
          empty="No deployments yet"
        />
      </Widget>
      <Widget title="Success rate" subtitle={`last ${recent.length || 0}`}>
        <Metric
          value={rate == null ? "—" : rate}
          unit={rate == null ? undefined : "%"}
          size="sm"
        />
        <StatusTracker
          label="Outcome of recent deployments, oldest first"
          height={20}
          cells={
            recent.length
              ? recent.map((r) => ({
                  key: r.id,
                  tone: tone(r.status),
                  title: `${shortId(r)} · ${new Date(r.created).toLocaleString()}`,
                  detail:
                    r.status === "superseded"
                      ? "Superseded"
                      : resolveStatus(r.status).label,
                }))
              : [{ key: "none", tone: "empty", title: "No deployments" }]
          }
        />
      </Widget>
      <Widget
        title="Serving"
        subtitle={
          activeRelease ? (
            <span className="ds-mono">{shortId(activeRelease)}</span>
          ) : undefined
        }
      >
        <div className="deploy-serving">
          {activeRelease ? (
            <Status
              status={activeStatus ?? activeRelease.status}
              meta={
                live && !Number.isNaN(live) ? formatAgo(live, now) : undefined
              }
            />
          ) : (
            <Status status="idle" />
          )}
        </div>
        <div className="deploy-serving-foot ds-tabular">
          <span>
            <strong>{running}</strong> of {total} container
            {total === 1 ? "" : "s"} running
          </span>
          {activeRelease?.branch && (
            <span className="ds-mono ds-truncate">{activeRelease.branch}</span>
          )}
        </div>
      </Widget>
    </div>
  );
}
