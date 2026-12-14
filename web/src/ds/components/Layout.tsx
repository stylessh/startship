import { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cx } from "../cx";
import { Icon } from "../../components/Icon";

/* ── Card ────────────────────────────────────────────────────── */

function CardRoot({
  interactive,
  className,
  ...props
}: ComponentProps<"section"> & { interactive?: boolean }) {
  return (
    <section
      {...props}
      className={cx("ds-card", className)}
      data-interactive={interactive ? "" : undefined}
    />
  );
}

function CardHeader({
  title,
  meta,
  actions,
  borderless,
  children,
}: {
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  borderless?: boolean;
  children?: ReactNode;
}) {
  return (
    <header
      className="ds-card-header"
      data-borderless={borderless ? "" : undefined}
    >
      {title && (
        <h2 className="ds-card-title">
          {title}
          {meta && <span className="ds-card-meta">{meta}</span>}
        </h2>
      )}
      {children}
      {actions && <div className="ds-card-actions">{actions}</div>}
    </header>
  );
}

/**
 * Surface for one job: a header with title + actions, a body and an
 * optional footer. The shadow carries the edge.
 */
export const Card = {
  Root: CardRoot,
  Header: CardHeader,
  Body: ({
    flush,
    className,
    ...props
  }: ComponentProps<"div"> & { flush?: boolean }) => (
    <div
      {...props}
      className={cx("ds-card-body", className)}
      data-flush={flush ? "" : undefined}
    />
  ),
  Footer: ({ className, ...props }: ComponentProps<"footer">) => (
    <footer {...props} className={cx("ds-card-footer", className)} />
  ),
};

/* ── Widget ──────────────────────────────────────────────────── */

/**
 * Small linked tile: title, optional badge/arrow, description or metric,
 * and a chart slot. Renders as <a> when `href` is set.
 */
export function Widget({
  title,
  subtitle,
  description,
  end,
  href,
  onClick,
  children,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  description?: ReactNode;
  end?: ReactNode;
  href?: string;
  onClick?: () => void;
  children?: ReactNode;
  className?: string;
}) {
  const body = (
    <>
      <div className="ds-widget-head">
        <span className="ds-widget-title">{title}</span>
        {subtitle && <span className="ds-widget-sub">{subtitle}</span>}
        {end && <span className="ds-widget-end">{end}</span>}
      </div>
      {description && (
        <div className="ds-widget-description">{description}</div>
      )}
      {children}
    </>
  );
  if (href)
    return (
      <a href={href} className={cx("ds-widget", className)}>
        {body}
      </a>
    );
  if (onClick)
    return (
      <button
        type="button"
        onClick={onClick}
        className={cx("ds-widget", className)}
      >
        {body}
      </button>
    );
  return <section className={cx("ds-widget", className)}>{body}</section>;
}

export function Metric({
  label,
  value,
  unit,
  delta,
  trend,
  size = "md",
}: {
  label?: ReactNode;
  value: ReactNode;
  unit?: ReactNode;
  delta?: ReactNode;
  trend?: "up" | "down" | "flat";
  size?: "sm" | "md";
}) {
  return (
    <div className="ds-metric" data-size={size === "md" ? undefined : size}>
      {label && <div className="ds-metric-label">{label}</div>}
      <div className="ds-metric-value">
        {value}
        {unit && <span className="ds-metric-unit">{unit}</span>}
        {delta && (
          <span className="ds-metric-delta" data-trend={trend}>
            {delta}
          </span>
        )}
      </div>
    </div>
  );
}

/* ── Sections (stacked accordion rows) ───────────────────────── */

function SectionsRoot({
  className,
  ...props
}: ComponentProps<typeof BaseAccordion.Root>) {
  return (
    <BaseAccordion.Root
      multiple
      {...props}
      className={cx("ds-sections", className as string)}
    />
  );
}

function SectionsItem({
  value,
  title,
  end,
  disabled,
  children,
}: {
  value: string;
  title: ReactNode;
  /** Right side of the row: duration, status icon, a small action. */
  end?: ReactNode;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <BaseAccordion.Item
      value={value}
      disabled={disabled}
      className="ds-section"
      data-disabled={disabled ? "" : undefined}
    >
      <BaseAccordion.Header className="ds-section-header">
        <BaseAccordion.Trigger className="ds-section-trigger">
          <span className="ds-section-chevron" aria-hidden="true">
            <Icon name="chevron" />
          </span>
          {title}
          {end && <span className="ds-section-end">{end}</span>}
        </BaseAccordion.Trigger>
      </BaseAccordion.Header>
      <BaseAccordion.Panel className="ds-section-panel">
        <div className="ds-section-content">{children}</div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  );
}

/** Vercel-style stack of collapsible rows (Build Logs, Summary, Checks…). */
export const Sections = { Root: SectionsRoot, Item: SectionsItem };

/* ── Properties ──────────────────────────────────────────────── */

/**
 * Key/value metadata. `inline` = Linear side panel rows (label | value).
 * `stacked` = Vercel deployment header (label above value, in columns).
 */
export function Properties({
  layout = "inline",
  columns,
  children,
  className,
}: {
  layout?: "inline" | "stacked";
  columns?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <dl
      className={cx("ds-properties", className)}
      data-layout={layout}
      style={columns ? ({ "--_cols": columns } as CSSProperties) : undefined}
    >
      {children}
    </dl>
  );
}

export function Property({
  label,
  children,
  className,
  style,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={cx("ds-property", className)} style={style}>
      <dt className="ds-property-label">{label}</dt>
      <dd className="ds-property-value">{children}</dd>
    </div>
  );
}

/** One line inside a Property value: icon + text, truncates. */
export function PropertyLine({
  icon,
  children,
}: {
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <span className="ds-property-line">
      {icon}
      <span className="ds-truncate">{children}</span>
    </span>
  );
}

/* ── Dense list (Linear) ─────────────────────────────────────── */

function ListRoot({
  divided,
  className,
  ...props
}: ComponentProps<"ul"> & { divided?: boolean }) {
  return (
    <ul
      {...props}
      className={cx("ds-list", className)}
      data-divided={divided ? "" : undefined}
    />
  );
}

function ListGroup({
  title,
  count,
  icon,
  end,
  children,
}: {
  title: ReactNode;
  count?: ReactNode;
  icon?: ReactNode;
  end?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="ds-list-group">
      <div className="ds-list-group-header">
        {icon}
        <span>{title}</span>
        {count != null && <span className="ds-list-count">{count}</span>}
        {end && <span style={{ marginLeft: "auto" }}>{end}</span>}
      </div>
      <ul className="ds-list">{children}</ul>
    </li>
  );
}

function ListRow({
  interactive,
  selected,
  className,
  ...props
}: ComponentProps<"li"> & { interactive?: boolean; selected?: boolean }) {
  return (
    <li
      tabIndex={interactive ? 0 : undefined}
      {...props}
      className={cx("ds-list-row", className)}
      data-interactive={interactive ? "" : undefined}
      data-selected={selected ? "" : undefined}
      aria-selected={selected || undefined}
    />
  );
}

function ListCell({
  grow,
  muted,
  end,
  width,
  className,
  style,
  ...props
}: ComponentProps<"span"> & {
  grow?: boolean;
  muted?: boolean;
  end?: boolean;
  width?: number;
}) {
  return (
    <span
      {...props}
      className={cx("ds-list-cell", className)}
      data-grow={grow ? "" : undefined}
      data-muted={muted ? "" : undefined}
      data-end={end ? "" : undefined}
      style={width ? { width, ...style } : style}
    />
  );
}

/** Condensed rows with fixed-width cells and sticky group headers. */
export const List = {
  Root: ListRoot,
  Group: ListGroup,
  Row: ListRow,
  Cell: ListCell,
};

/* ── Page ────────────────────────────────────────────────────── */

export function Page({
  maxWidth,
  className,
  style,
  ...props
}: ComponentProps<"div"> & { maxWidth?: number }) {
  return (
    <div
      {...props}
      className={cx("ds-page", className)}
      style={
        {
          ...style,
          ...(maxWidth ? { "--_max": `${maxWidth}px` } : {}),
        } as CSSProperties
      }
    />
  );
}

export function PageHeader({
  title,
  description,
  actions,
  leading,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  leading?: ReactNode;
}) {
  return (
    <header className="ds-page-header">
      {leading}
      <div className="ds-stack" style={{ "--_gap": "2px" } as CSSProperties}>
        <h1 className="ds-page-title">{title}</h1>
        {description && <p className="ds-page-description">{description}</p>}
      </div>
      {actions && <div className="ds-page-actions">{actions}</div>}
    </header>
  );
}

/** Screenshot / preview frame with a placeholder and an error tone. */
export function Shot({
  src,
  alt = "",
  tone,
  children,
}: {
  src?: string;
  alt?: string;
  tone?: "error";
  children?: ReactNode;
}) {
  return (
    <div className="ds-shot" data-tone={tone}>
      {src ? <img src={src} alt={alt} /> : (children ?? "No preview available")}
    </div>
  );
}

/* ── Timeline ────────────────────────────────────────────────── */

/** Vertical event list with status dots joined by a rail (activity feeds). */
export function Timeline({
  items,
}: {
  items: Array<{ label: ReactNode; time?: ReactNode; dot?: ReactNode }>;
}) {
  return (
    <ol className="ds-timeline">
      {items.map((item, i) => (
        <li key={i} className="ds-timeline-item">
          <span className="ds-timeline-dot">{item.dot}</span>
          <span className="ds-timeline-label">{item.label}</span>
          {item.time && <span className="ds-timeline-time">{item.time}</span>}
        </li>
      ))}
    </ol>
  );
}
