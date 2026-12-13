import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  BarChart,
  Delta,
  MetricTabs,
  StatusTracker,
  TimeSeriesChart,
  formatAgo,
  formatBytes,
  formatDuration,
  monotonePath,
  niceScale,
  segments,
} from ".";

describe("scale helpers", () => {
  it("rounds ranges to even ticks", () => {
    expect(niceScale(0, 2923, 3)).toEqual({
      min: 0,
      max: 3000,
      ticks: [0, 1000, 2000, 3000],
    });
    expect(niceScale(0, 0).max).toBeGreaterThan(0);
  });

  it("keeps monotone curves inside the data", () => {
    const d = monotonePath([
      [0, 10],
      [10, 0],
      [20, 0],
      [30, 10],
    ]);
    const ys = [...d.matchAll(/[ ,](-?[\d.]+)(?=[ C]|$)/g)].map((m) => +m[1]);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(10);
  });

  it("splits series at gaps", () => {
    expect(segments([1, 2, null, 3])).toEqual([
      { start: 0, values: [1, 2] },
      { start: 3, values: [3] },
    ]);
  });

  it("formats durations, bytes and relative times", () => {
    expect(formatDuration(450)).toBe("450ms");
    expect(formatDuration(67_000)).toBe("1m 7s");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatAgo(0, 3 * 3600_000)).toBe("3h ago");
    expect(formatAgo(0, 10_000)).toBe("Now");
  });
});

describe("charts", () => {
  const x = [0, 60_000, 120_000];

  it("exposes a data table and moves the readout with arrow keys", () => {
    render(
      <TimeSeriesChart
        label="Requests"
        x={x}
        series={[{ key: "r", label: "Requests", values: [4, 8, 2] }]}
        now={120_000}
      />,
    );
    const chart = screen.getByRole("figure", { name: "Requests" });
    expect(screen.getByRole("table")).toHaveTextContent("Requests");
    fireEvent.keyDown(chart, { key: "End" });
    expect(chart).toHaveAttribute("data-active", "2");
    fireEvent.keyDown(chart, { key: "ArrowLeft" });
    expect(chart).toHaveAttribute("data-active", "1");
    fireEvent.keyDown(chart, { key: "Escape" });
    expect(chart).not.toHaveAttribute("data-active");
  });

  it("shows the empty message without data", () => {
    render(
      <TimeSeriesChart
        label="Empty"
        x={x}
        series={[{ key: "r", label: "Requests", values: [null, null, null] }]}
        empty="No requests yet"
      />,
    );
    expect(screen.getByText("No requests yet")).toBeInTheDocument();
  });

  it("selects a bar with Enter", () => {
    let picked = -1;
    render(
      <BarChart
        label="Builds"
        categories={["a", "b"]}
        stacks={[{ key: "b", label: "Build", values: [3, 5] }]}
        onSelect={(i) => (picked = i)}
      />,
    );
    const chart = screen.getByRole("figure", { name: "Builds" });
    fireEvent.keyDown(chart, { key: "Home" });
    fireEvent.keyDown(chart, { key: "Enter" });
    expect(picked).toBe(0);
  });

  it("switches metric tabs with arrows", () => {
    let value = "a";
    const { rerender } = render(
      <MetricTabs
        label="Metric"
        value={value}
        onChange={(k) => (value = k)}
        tabs={[
          { key: "a", label: "Requests", value: 1 },
          { key: "b", label: "Errors", value: 2 },
        ]}
      />,
    );
    fireEvent.keyDown(screen.getByRole("tab", { name: /Requests/ }), {
      key: "ArrowRight",
    });
    expect(value).toBe("b");
    rerender(<span />);
  });

  it("colors deltas by direction and polarity", () => {
    const { container } = render(
      <>
        <Delta value={0.2} />
        <Delta value={0.2} goodWhen="down" />
      </>,
    );
    const [up, bad] = container.querySelectorAll(".delta");
    expect(up).toHaveClass("good");
    expect(bad).toHaveClass("bad");
  });

  it("lists tracker outcomes for screen readers", () => {
    render(
      <StatusTracker
        label="Deploys"
        cells={[
          { key: "1", tone: "success", title: "dpl_1" },
          { key: "2", tone: "error", title: "dpl_2" },
        ]}
      />,
    );
    expect(screen.getByText("dpl_2: Failed")).toBeInTheDocument();
  });
});
