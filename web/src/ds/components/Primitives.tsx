import { Separator as BaseSeparator } from "@base-ui/react/separator";
import { Meter as BaseMeter } from "@base-ui/react/meter";
import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cx } from "../cx";

/* ── Badge ───────────────────────────────────────────────────── */

export type Tone =
  | "neutral"
  | "inverted"
  | "green"
  | "amber"
  | "red"
  | "blue"
  | "violet"
  | "pink"
  | "orange"
  | "cyan"
  | "accent";

const CATEGORY_TONES: Tone[] = ["blue", "violet", "pink", "orange", "cyan"];

/** A stable color for a category name. Never returns a status color. */
export function categoryTone(name: string): Tone {
  let hash = 0;
  for (const char of name.trim().toLowerCase())
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return CATEGORY_TONES[Math.abs(hash) % CATEGORY_TONES.length];
}

/**
 * Compact label for metadata (Current, Pro, Production, 3 recommendations).
 * For lifecycle status use `Status` instead.
 */
export function Badge({
  tone = "neutral",
  appearance = "soft",
  size = "md",
  className,
  ...props
}: ComponentProps<"span"> & {
  tone?: Tone;
  appearance?: "soft" | "outline" | "text" | "square";
  size?: "sm" | "md";
}) {
  return (
    <span
      {...props}
      className={cx("ds-badge", className)}
      data-tone={tone === "neutral" ? undefined : tone}
      data-appearance={appearance === "soft" ? undefined : appearance}
      data-size={size === "md" ? undefined : size}
    />
  );
}

/* ── Status ──────────────────────────────────────────────────── */

export type StatusKind =
  "ready" | "building" | "queued" | "error" | "canceled" | "info";

const STATUS_MAP: Record<string, { kind: StatusKind; label: string }> = {
  running: { kind: "ready", label: "Ready" },
  ready: { kind: "ready", label: "Ready" },
  active: { kind: "ready", label: "Active" },
  succeeded: { kind: "ready", label: "Succeeded" },
  healthy: { kind: "ready", label: "Healthy" },
  building: { kind: "building", label: "Building" },
  testing: { kind: "building", label: "Testing" },
  starting: { kind: "building", label: "Starting" },
  activating: { kind: "building", label: "Activating" },
  deploying: { kind: "building", label: "Deploying" },
  issuing: { kind: "building", label: "Issuing" },
  queued: { kind: "queued", label: "Queued" },
  pending: { kind: "queued", label: "Pending" },
  sleeping: { kind: "queued", label: "Sleeping" },
  idle: { kind: "queued", label: "Not deployed" },
  failed: { kind: "error", label: "Error" },
  error: { kind: "error", label: "Error" },
  timed_out: { kind: "error", label: "Timed out" },
  expired: { kind: "error", label: "Expired" },
  canceled: { kind: "canceled", label: "Canceled" },
  stopped: { kind: "canceled", label: "Stopped" },
  suspended: { kind: "canceled", label: "Suspended" },
};

/** Maps any Startship status string to one of six visual kinds and a label. */
export function resolveStatus(status?: string): {
  kind: StatusKind;
  label: string;
} {
  const key = (status || "idle").toLowerCase();
  return (
    STATUS_MAP[key] ?? {
      kind: "queued",
      label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, " "),
    }
  );
}

export function StatusDot({
  status,
  size = "md",
  pulse,
  className,
  ...props
}: ComponentProps<"span"> & {
  status: StatusKind;
  size?: "sm" | "md";
  pulse?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      {...props}
      className={cx("ds-status-dot", className)}
      data-status={status}
      data-size={size === "md" ? undefined : size}
      data-pulse={(pulse ?? status === "building") ? "" : undefined}
    />
  );
}

/**
 * Dot + label + optional meta, the Vercel "● Ready  Latest" pattern.
 * Pass a raw API status; the label is derived unless you give one.
 */
export function Status({
  status,
  label,
  meta,
  className,
}: {
  status?: string;
  label?: ReactNode;
  meta?: ReactNode;
  className?: string;
}) {
  const resolved = resolveStatus(status);
  return (
    <span className={cx("ds-status", className)}>
      <StatusDot status={resolved.kind} />
      <span>{label ?? resolved.label}</span>
      {meta && <span className="ds-status-meta">{meta}</span>}
    </span>
  );
}

/* ── Kbd ─────────────────────────────────────────────────────── */

export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return <kbd {...props} className={cx("ds-kbd", className)} />;
}

/* ── Avatar ──────────────────────────────────────────────────── */

export function Avatar({
  src,
  name,
  size = 20,
  shape = "circle",
  className,
}: {
  src?: string;
  name: string;
  size?: number;
  shape?: "circle" | "square";
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <BaseAvatar.Root
      className={cx("ds-avatar", className)}
      data-shape={shape}
      style={{ "--_s": `${size}px` } as CSSProperties}
    >
      {src && <BaseAvatar.Image src={src} alt="" />}
      <BaseAvatar.Fallback>{initials}</BaseAvatar.Fallback>
    </BaseAvatar.Root>
  );
}

/* ── Separator ───────────────────────────────────────────────── */

export function Separator({
  orientation = "horizontal",
  className,
}: {
  orientation?: "horizontal" | "vertical";
  className?: string;
}) {
  return (
    <BaseSeparator
      orientation={orientation}
      className={cx("ds-separator", className)}
      data-orientation={orientation}
    />
  );
}

/* ── Spinner ─────────────────────────────────────────────────── */

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <span className="ds-spinner" role="status" aria-label={label} />;
}

/* ── Meter ───────────────────────────────────────────────────── */

export function Meter({
  label,
  value,
  max = 100,
  valueLabel,
  color,
}: {
  label: ReactNode;
  value: number;
  max?: number;
  valueLabel?: ReactNode;
  color?: string;
}) {
  return (
    <BaseMeter.Root value={value} max={max} className="ds-meter">
      <div className="ds-meter-head">
        <BaseMeter.Label>{label}</BaseMeter.Label>
        <strong className="ds-tabular">
          {valueLabel ?? <BaseMeter.Value />}
        </strong>
      </div>
      <BaseMeter.Track className="ds-meter-track">
        <BaseMeter.Indicator
          className="ds-meter-indicator"
          style={color ? ({ "--_c": color } as CSSProperties) : undefined}
        />
      </BaseMeter.Track>
    </BaseMeter.Root>
  );
}

/* ── Sparkline ───────────────────────────────────────────────── */

/** Tiny trend line for widgets. Full charts live in the charts module. */
export function Sparkline({
  data,
  height = 36,
  color,
  area = true,
  label,
}: {
  data: number[];
  height?: number;
  color?: string;
  area?: boolean;
  label?: string;
}) {
  const w = 100;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;
  const points = data.map((v, i) => [
    (i / Math.max(data.length - 1, 1)) * w,
    height - 1 - ((v - min) / span) * (height - 2),
  ]);
  const line = points.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join("");
  return (
    <svg
      className="ds-sparkline"
      viewBox={`0 0 ${w} ${height}`}
      preserveAspectRatio="none"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ "--_h": `${height}px`, "--_c": color } as CSSProperties}
    >
      {area && (
        <path
          className="ds-sparkline-area"
          d={`${line}L${w},${height}L0,${height}Z`}
        />
      )}
      <path className="ds-sparkline-line" d={line} />
    </svg>
  );
}

/* ── Callout ─────────────────────────────────────────────────── */

export function Callout({
  tone = "neutral",
  icon,
  title,
  children,
  action,
}: {
  tone?: "neutral" | "red" | "amber" | "blue" | "green";
  icon?: ReactNode;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className="ds-callout"
      role={tone === "red" ? "alert" : undefined}
      data-tone={tone === "neutral" ? undefined : tone}
    >
      {icon}
      <div
        className="ds-stack"
        style={{ "--_gap": "2px", flex: 1 } as CSSProperties}
      >
        {title && <div className="ds-callout-title">{title}</div>}
        {children && <div className="ds-callout-body">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/* ── Empty state ─────────────────────────────────────────────── */

export function EmptyState({
  icon,
  title,
  description,
  actions,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="ds-empty">
      {icon && <div className="ds-empty-icon">{icon}</div>}
      <div className="ds-empty-title">{title}</div>
      {description && <div className="ds-empty-description">{description}</div>}
      {actions && <div className="ds-empty-actions">{actions}</div>}
    </div>
  );
}
