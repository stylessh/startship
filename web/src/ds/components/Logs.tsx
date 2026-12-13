import type { CSSProperties, ReactNode } from "react";
import { Fragment, useMemo, useState } from "react";
import { cx } from "../cx";
import { Icon } from "../../components/Icon";
import { SearchInput } from "./Forms";
import { Button } from "./Button";

export type LogLevel = "info" | "warn" | "error" | "muted";
export interface LogEntry {
  id?: string | number;
  time: string;
  text: string;
  level?: LogLevel;
}

function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const out: ReactNode[] = [];
  let at = 0;
  for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, at)) {
    out.push(
      text.slice(at, i),
      <mark key={i}>{text.slice(i, i + q.length)}</mark>,
    );
    at = i + q.length;
  }
  out.push(text.slice(at));
  return out.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}

export function LogLine({
  entry,
  query = "",
}: {
  entry: LogEntry;
  query?: string;
}) {
  return (
    <div
      className="ds-log-line"
      data-level={entry.level === "info" ? undefined : entry.level}
    >
      <span className="ds-log-time">{entry.time}</span>
      <span className="ds-log-text">{highlight(entry.text, query)}</span>
    </div>
  );
}

/**
 * Build / runtime log with a toolbar: line count, error + warning filters
 * and find-in-logs. Owns filter state; pass `entries` already parsed.
 * For very long logs, swap the body for a virtualized list of LogLine.
 */
export function LogView({
  entries,
  maxHeight = 420,
  timeWidth = 104,
  toolbarStart,
  className,
}: {
  entries: LogEntry[];
  maxHeight?: number;
  timeWidth?: number;
  toolbarStart?: ReactNode;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<LogLevel | null>(null);
  const errors = entries.filter((e) => e.level === "error").length;
  const warnings = entries.filter((e) => e.level === "warn").length;
  const visible = useMemo(
    () =>
      entries.filter(
        (e) =>
          (!level || e.level === level) &&
          (!query || e.text.toLowerCase().includes(query.toLowerCase())),
      ),
    [entries, level, query],
  );
  const toggle = (next: LogLevel) =>
    setLevel((cur) => (cur === next ? null : next));
  return (
    <div className={cx("ds-log", className)}>
      <div className="ds-log-toolbar">
        {toolbarStart}
        <span className="ds-tabular">
          {visible.length === entries.length
            ? `${entries.length} lines`
            : `${visible.length} of ${entries.length} lines`}
        </span>
        <div className="ds-log-toolbar-end">
          <Button
            size="sm"
            variant={level === "error" ? "tertiary" : "ghost"}
            aria-pressed={level === "error"}
            onClick={() => toggle("error")}
            className="ds-log-count"
            data-level="error"
            tooltip="Show errors only"
          >
            <Icon name="close" />
            {errors}
          </Button>
          <Button
            size="sm"
            variant={level === "warn" ? "tertiary" : "ghost"}
            aria-pressed={level === "warn"}
            onClick={() => toggle("warn")}
            className="ds-log-count"
            data-level="warn"
            tooltip="Show warnings only"
          >
            <Icon name="flag" />
            {warnings}
          </Button>
          <div className="ds-log-search">
            <SearchInput
              size="sm"
              placeholder="Find in logs"
              shortcut="⌘F"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              aria-label="Find in logs"
            />
          </div>
        </div>
      </div>
      <div
        className="ds-log-body"
        role="log"
        style={
          {
            "--_max": `${maxHeight}px`,
            "--_gutter": `${timeWidth}px`,
          } as CSSProperties
        }
      >
        {visible.map((entry, i) => (
          <LogLine key={entry.id ?? i} entry={entry} query={query} />
        ))}
      </div>
    </div>
  );
}
