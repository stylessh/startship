import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

/** Width and height of an element, kept current with a ResizeObserver. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const { width, height } = el.getBoundingClientRect();
      setSize((s) =>
        s.width === width && s.height === height ? s : { width, height },
      );
    };
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * Hover and keyboard focus over an indexed chart. Pointer picks the nearest
 * column; arrows, Home and End move it; Escape clears.
 */
export function useActiveIndex(length: number, xAt: (i: number) => number) {
  const [active, setActive] = useState<number | null>(null);
  const nearest = useCallback(
    (x: number) => {
      let best = 0,
        distance = Infinity;
      for (let i = 0; i < length; i++) {
        const d = Math.abs(xAt(i) - x);
        if (d < distance) {
          distance = d;
          best = i;
        }
      }
      return best;
    },
    [length, xAt],
  );
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!length) return;
    const box = event.currentTarget.getBoundingClientRect();
    setActive(nearest(event.clientX - box.left));
  };
  const onPointerLeave = () => setActive(null);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!length) return;
    const last = length - 1;
    const next =
      event.key === "ArrowRight"
        ? Math.min(last, (active ?? -1) + 1)
        : event.key === "ArrowLeft"
          ? Math.max(0, (active ?? length) - 1)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : event.key === "Escape"
                ? null
                : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
  };
  const onBlur = () => setActive(null);
  return {
    active,
    setActive,
    handlers: { onPointerMove, onPointerLeave, onKeyDown, onBlur },
  };
}

/** Rough width of a 10px monospace tick label, so gutters size before paint. */
export const tickWidth = (text: string) => text.length * 6.1;

export interface TooltipRow {
  key: string;
  label: ReactNode;
  value: ReactNode;
  color?: string;
  shape?: "square" | "line";
}

/** Floating readout that follows the active column and flips at the midline. */
export function ChartTooltip({
  x,
  width,
  top = 4,
  title,
  rows,
  foot,
}: {
  x: number;
  width: number;
  top?: number;
  title?: ReactNode;
  rows: TooltipRow[];
  foot?: ReactNode;
}) {
  const flip = x > width / 2;
  return (
    <div
      className="chart-tooltip"
      role="presentation"
      style={{
        transform: `translate(${flip ? `calc(${x - 12}px - 100%)` : `${x + 12}px`}, ${top}px)`,
      }}
    >
      {title != null && <div className="chart-tooltip-title">{title}</div>}
      {rows.map((row) => (
        <div className="chart-tooltip-row" key={row.key}>
          <span
            className={`chart-swatch${row.shape === "line" ? " line" : ""}`}
            style={{ background: row.color }}
          />
          <span>{row.label}</span>
          <strong>{row.value}</strong>
        </div>
      ))}
      {foot != null && <div className="chart-tooltip-foot">{foot}</div>}
    </div>
  );
}

export interface LegendItem {
  key: string;
  label: ReactNode;
  color: string;
  value?: ReactNode;
  shape?: "square" | "line";
}

export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <div className="chart-legend">
      {items.map((item) => (
        <span key={item.key}>
          <i
            className={`chart-swatch${item.shape === "line" ? " line" : ""}`}
            style={{ background: item.color }}
          />
          {item.label}
          {item.value != null && <strong>{item.value}</strong>}
        </span>
      ))}
    </div>
  );
}

/** Screen-reader table standing in for the drawing. */
export function ChartTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: string[];
  rows: string[][];
}) {
  return (
    <div className="chart-sr">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
