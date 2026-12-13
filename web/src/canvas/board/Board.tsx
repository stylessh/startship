import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { frames, frameUrl, type ResolvedFrame } from "../registry";
import { FLOW_LABEL, layoutBoard, type PlacedFrame, type Rect } from "./layout";

interface Camera {
  x: number;
  y: number;
  zoom: number;
}
type Theme = "dark" | "light";

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 4;
/** Frames booting at the same time. */
const MAX_LOADING = 4;
const CAMERA_KEY = "startship-canvas-camera";
const THEME_KEY = "startship-canvas-theme";
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

function readHashFrame() {
  return new URLSearchParams(location.hash.slice(1)).get("frame") ?? "";
}
function writeHashFrame(key: string) {
  const next = key ? `#frame=${encodeURIComponent(key)}` : " ";
  history.replaceState(null, "", next === " " ? location.pathname : next);
}

export function Board() {
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [camera, setCamera] = useState<Camera>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CAMERA_KEY) || "null");
      if (saved && typeof saved.zoom === "number") return saved;
    } catch {
      /* ignore */
    }
    return { x: 0, y: 0, zoom: 0.25 };
  });
  const [theme, setTheme] = useState<Theme>(() =>
    localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark",
  );
  const [selected, setSelected] = useState(readHashFrame);
  const [focused, setFocused] = useState("");
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [mounted, setMounted] = useState<Set<string>>(() => new Set());
  const [ready, setReady] = useState<Set<string>>(() => new Set());
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);

  const visibleFrames = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? frames.filter((f) =>
          [f.feature, f.flow, f.title, f.note ?? ""]
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : frames;
  }, [query]);
  const { sections, placed, bounds } = useMemo(
    () => layoutBoard(visibleFrames),
    [visibleFrames],
  );
  const placedByKey = useMemo(
    () => new Map(placed.map((p) => [p.frame.key, p])),
    [placed],
  );

  useLayoutEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(() =>
      setSize({ w: el.clientWidth, h: el.clientHeight }),
    );
    observer.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const id = setTimeout(
      () => localStorage.setItem(CAMERA_KEY, JSON.stringify(camera)),
      200,
    );
    return () => clearTimeout(id);
  }, [camera]);
  useEffect(() => localStorage.setItem(THEME_KEY, theme), [theme]);

  const zoomTo = useCallback(
    (rect: Rect, padding = 0.9, maxZoom = 1) => {
      if (!size.w || !size.h) return;
      const zoom = clamp(
        Math.min((size.w * padding) / rect.w, (size.h * padding) / rect.h),
        MIN_ZOOM,
        maxZoom,
      );
      setCamera({
        zoom,
        x: size.w / 2 - (rect.x + rect.w / 2) * zoom,
        y: size.h / 2 - (rect.y + rect.h / 2) * zoom,
      });
    },
    [size],
  );
  const fitAll = useCallback(() => zoomTo(bounds, 0.92), [bounds, zoomTo]);
  const focusFrame = useCallback(
    (key: string) => {
      const p = placedByKey.get(key);
      if (!p) return;
      setSelected(key);
      writeHashFrame(key);
      zoomTo(p, 0.86, 1);
    },
    [placedByKey, zoomTo],
  );

  // First layout: honour a deep link, else fit everything if no saved camera.
  const initialised = useRef(false);
  useEffect(() => {
    if (initialised.current || !size.w) return;
    initialised.current = true;
    const linked = readHashFrame();
    if (linked && placedByKey.has(linked)) focusFrame(linked);
    else if (!localStorage.getItem(CAMERA_KEY)) fitAll();
  }, [size, placedByKey, focusFrame, fitAll]);

  // Mount frames once they come near the viewport and keep them alive after.
  // Each frame boots a whole app, so only a few load at once, nearest first.
  useEffect(() => {
    if (!size.w || camera.zoom < 0.04) return;
    const margin = 0.5;
    const view = {
      x: (-camera.x - size.w * margin) / camera.zoom,
      y: (-camera.y - size.h * margin) / camera.zoom,
      w: (size.w * (1 + 2 * margin)) / camera.zoom,
      h: (size.h * (1 + 2 * margin)) / camera.zoom,
    };
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const waiting = placed
      .filter(
        (p) =>
          !mounted.has(p.frame.key) &&
          p.x < view.x + view.w &&
          p.x + p.w > view.x &&
          p.y < view.y + view.h &&
          p.y + p.h > view.y,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) -
          Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy),
      );
    const loading = [...mounted].filter((key) => !ready.has(key)).length;
    const slots = MAX_LOADING - loading;
    if (slots <= 0 || !waiting.length) return;
    setMounted((prev) => {
      const next = new Set(prev);
      waiting.slice(0, slots).forEach((p) => next.add(p.frame.key));
      return next;
    });
  }, [camera, size, placed, mounted, ready]);

  useEffect(() => {
    document
      .querySelector('.cv-tree [aria-current="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  const markReady = useCallback(
    (key: string) =>
      setReady((prev) => (prev.has(key) ? prev : new Set(prev).add(key))),
    [],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type !== "canvas-frame-ready") return;
      const iframe = [...document.querySelectorAll("iframe")].find(
        (f) => f.contentWindow === event.source,
      );
      const key = iframe?.dataset.key;
      if (key) markReady(key);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [markReady]);

  // Wheel: pan by default, zoom with ctrl/⌘ (trackpad pinch sends ctrlKey).
  useEffect(() => {
    const el = viewport.current!;
    const onWheel = (event: WheelEvent) => {
      if (focused) {
        const target = event.target as HTMLElement;
        if (target.closest(`[data-frame="${CSS.escape(focused)}"]`)) return;
      }
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (event.ctrlKey || event.metaKey) {
        const scale = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002));
        setCamera((c) => {
          const zoom = clamp(c.zoom * scale, MIN_ZOOM, MAX_ZOOM);
          const k = zoom / c.zoom;
          return { zoom, x: px - (px - c.x) * k, y: py - (py - c.y) * k };
        });
      } else {
        const dx =
          event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
        const dy = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
        setCamera((c) => ({ ...c, x: c.x - dx, y: c.y - dy }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [focused]);

  const zoomBy = useCallback(
    (factor: number) =>
      setCamera((c) => {
        const zoom = clamp(c.zoom * factor, MIN_ZOOM, MAX_ZOOM);
        const k = zoom / c.zoom;
        const cx = size.w / 2;
        const cy = size.h / 2;
        return { zoom, x: cx - (cx - c.x) * k, y: cy - (cy - c.y) * k };
      }),
    [size],
  );
  const step = useCallback(
    (direction: 1 | -1) => {
      const list = placed.map((p) => p.frame.key);
      if (!list.length) return;
      const index = list.indexOf(selected);
      const next =
        list[(index + direction + list.length) % list.length] ?? list[0];
      focusFrame(next);
    },
    [placed, selected, focusFrame],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea")) return;
      if (event.code === "Space" && !event.repeat) setSpaceHeld(true);
      if (event.key === "Escape") {
        if (focused) setFocused("");
        else {
          setSelected("");
          writeHashFrame("");
        }
      }
      if (event.shiftKey && event.code === "Digit1") fitAll();
      if (event.shiftKey && event.code === "Digit2" && selected)
        focusFrame(selected);
      if (!event.shiftKey && event.code === "Digit0")
        setCamera((c) => {
          const cx = size.w / 2;
          const cy = size.h / 2;
          const k = 1 / c.zoom;
          return { zoom: 1, x: cx - (cx - c.x) * k, y: cy - (cy - c.y) * k };
        });
      if (event.key === "=" || event.key === "+") zoomBy(1.25);
      if (event.key === "-") zoomBy(0.8);
      if (event.key === "ArrowRight" || event.key === "n") step(1);
      if (event.key === "ArrowLeft" || event.key === "p") step(-1);
      if (event.key === "Enter" && selected) setFocused(selected);
      if (event.key === "r" && !event.metaKey && !event.ctrlKey) {
        setReady(new Set());
        setMounted(new Set());
        setRevision((r) => r + 1);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [focused, selected, size, fitAll, focusFrame, zoomBy, step]);

  // Pointer: drag anywhere (outside a focused frame) to pan, click to select.
  const drag = useRef<{
    x: number;
    y: number;
    cx: number;
    cy: number;
    moved: boolean;
  } | null>(null);
  function onPointerDown(event: React.PointerEvent) {
    const target = event.target as HTMLElement;
    if (target.closest(".cv-ui")) return;
    if (focused && target.closest(`[data-frame="${CSS.escape(focused)}"]`))
      return;
    if (event.button !== 0 && event.button !== 1) return;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      cx: camera.x,
      cy: camera.y,
      moved: false,
    };
  }
  function onPointerMove(event: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    setPanning(true);
    setCamera((c) => ({ ...c, x: d.cx + dx, y: d.cy + dy }));
  }
  function onPointerUp(event: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    if (!d || d.moved) return;
    const key = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-frame]",
    )?.dataset.frame;
    if (key) {
      setSelected(key);
      writeHashFrame(key);
    } else {
      setSelected("");
      setFocused("");
      writeHashFrame("");
    }
  }

  const selectedFrame = placedByKey.get(selected)?.frame;
  const inverse = 1 / camera.zoom;
  const worldStyle = {
    transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
    "--inv": inverse,
    "--z": camera.zoom,
  } as CSSProperties;
  // Level of detail: fewer labels as frames shrink, so text never piles up.
  const lod = camera.zoom < 0.08 ? 0 : camera.zoom < 0.22 ? 1 : 2;
  const gridSize = 24 * camera.zoom;
  const gridStyle = {
    backgroundSize: `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${camera.x}px ${camera.y}px`,
    opacity: camera.zoom < 0.15 ? 0 : 1,
  } as CSSProperties;

  return (
    <div className={`cv-root cv-lod-${lod}`}>
      <aside className="cv-ui cv-layers" aria-label="Frames">
        <header className="cv-brand">
          <strong>Startship canvas</strong>
          <span>{frames.length} frames</span>
        </header>
        <input
          className="cv-search"
          placeholder="Filter frames…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <nav className="cv-tree">
          {sections.map((section) => (
            <section key={section.feature}>
              <button
                className="cv-tree-feature"
                onClick={() => zoomTo(section, 0.92)}
              >
                {section.feature}
              </button>
              {section.flows.map((flow) => (
                <div key={flow.flow}>
                  <button
                    className="cv-tree-flow"
                    onClick={() => zoomTo(flow, 0.92)}
                  >
                    {flow.flow}
                    <span>{flow.frames.length}</span>
                  </button>
                  {flow.frames.map(({ frame }) => (
                    <button
                      key={frame.key}
                      className="cv-tree-frame"
                      aria-current={frame.key === selected}
                      onClick={() => focusFrame(frame.key)}
                    >
                      {frame.title}
                    </button>
                  ))}
                </div>
              ))}
            </section>
          ))}
          {!sections.length && <p className="cv-empty">No frames match.</p>}
        </nav>
        <footer className="cv-help">
          <span>
            <kbd>Scroll</kbd> pan · <kbd>⌘/Ctrl</kbd>+scroll zoom
          </span>
          <span>
            <kbd>⇧1</kbd> fit · <kbd>⇧2</kbd> selection · <kbd>0</kbd> 100%
          </span>
          <span>
            <kbd>←</kbd>
            <kbd>→</kbd> step · <kbd>Enter</kbd> interact · <kbd>R</kbd> reload
          </span>
        </footer>
      </aside>

      <div
        ref={viewport}
        className={`cv-viewport${spaceHeld || panning ? " cv-grabbing" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="cv-grid" style={gridStyle} />
        <div className="cv-world" style={worldStyle}>
          {sections.map((section) => (
            <div
              key={section.feature}
              className="cv-section"
              style={{
                left: section.x,
                top: section.y,
                width: section.w,
                height: section.h,
              }}
            >
              <h2 className="cv-section-title">{section.feature}</h2>
            </div>
          ))}
          {sections.flatMap((section) =>
            section.flows.map((flow) => (
              <h3
                key={`${section.feature}/${flow.flow}`}
                className="cv-flow-title"
                style={{ left: flow.x, top: flow.y + FLOW_LABEL }}
              >
                {flow.flow}
              </h3>
            )),
          )}
          {placed.map((p) => (
            <Frame
              key={p.frame.key}
              placed={p}
              theme={theme}
              revision={revision}
              mounted={mounted.has(p.frame.key)}
              ready={ready.has(p.frame.key)}
              selected={p.frame.key === selected}
              focused={p.frame.key === focused}
              onFocus={() => setFocused(p.frame.key)}
              onStuck={() => markReady(p.frame.key)}
            />
          ))}
        </div>
        {focused && (
          <div className="cv-ui cv-focus-hint">
            Interacting with the frame · <kbd>Esc</kbd> to return to the canvas
          </div>
        )}
      </div>

      <div className="cv-ui cv-toolbar">
        <button onClick={() => zoomBy(0.8)} aria-label="Zoom out">
          −
        </button>
        <button
          className="cv-zoom"
          onClick={fitAll}
          title="Fit everything (⇧1)"
        >
          {Math.round(camera.zoom * 100)}%
        </button>
        <button onClick={() => zoomBy(1.25)} aria-label="Zoom in">
          +
        </button>
        <span className="cv-sep" />
        <button
          onClick={() => {
            setReady(new Set());
            setMounted(new Set());
            setTheme(theme === "dark" ? "light" : "dark");
          }}
          title="Theme the frames render in"
        >
          {theme === "dark" ? "Dark" : "Light"}
        </button>
        <button
          onClick={() => {
            setReady(new Set());
            setMounted(new Set());
            setRevision((r) => r + 1);
          }}
          title="Reload frames (R)"
        >
          Reload
        </button>
        {selectedFrame && (
          <>
            <span className="cv-sep" />
            <span className="cv-current">
              {selectedFrame.flow} / {selectedFrame.title}
            </span>
            <button onClick={() => setFocused(selectedFrame.key)}>
              Interact
            </button>
            <a
              className="cv-button"
              href={frameUrl(selectedFrame, theme)}
              target="_blank"
              rel="noreferrer"
            >
              Open ↗
            </a>
            <button
              onClick={() =>
                void navigator.clipboard.writeText(
                  `${location.origin}${location.pathname}#frame=${encodeURIComponent(selectedFrame.key)}`,
                )
              }
              title="Copy a link straight to this frame"
            >
              Copy link
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function Frame({
  placed,
  theme,
  revision,
  mounted,
  ready,
  selected,
  focused,
  onFocus,
  onStuck,
}: {
  placed: PlacedFrame;
  theme: Theme;
  revision: number;
  mounted: boolean;
  ready: boolean;
  selected: boolean;
  focused: boolean;
  onFocus: () => void;
  onStuck: () => void;
}) {
  const { frame, x, y, w, h } = placed;
  return (
    <div
      className={`cv-frame${selected ? " is-selected" : ""}${focused ? " is-focused" : ""}`}
      data-frame={frame.key}
      style={
        { left: x, top: y, width: w, height: h, "--fw": w } as CSSProperties
      }
      onDoubleClick={onFocus}
    >
      <div className="cv-frame-label">
        <strong>{frame.title}</strong>
        {frame.note && <span>{frame.note}</span>}
        <em>
          {w}×{h}
        </em>
      </div>
      <FrameSurface
        frame={frame}
        theme={theme}
        revision={revision}
        mounted={mounted}
        ready={ready}
        onStuck={onStuck}
      />
    </div>
  );
}

function FrameSurface({
  frame,
  theme,
  revision,
  mounted,
  ready,
  onStuck,
}: {
  frame: ResolvedFrame;
  theme: Theme;
  revision: number;
  mounted: boolean;
  ready: boolean;
  onStuck: () => void;
}) {
  // A frame that never reports ready (crash, endless request) must not hold
  // a loading slot forever.
  useEffect(() => {
    if (!mounted || ready) return;
    const id = setTimeout(onStuck, 10_000);
    return () => clearTimeout(id);
  }, [mounted, ready, revision, theme, onStuck]);
  return (
    <div className={`cv-surface cv-surface-${theme}`}>
      {mounted && (
        <iframe
          key={`${theme}-${revision}`}
          data-key={frame.key}
          title={`${frame.flow}: ${frame.title}`}
          src={frameUrl(frame, theme)}
          width={frame.width}
          height={frame.height}
        />
      )}
      {!ready && (
        <div className="cv-placeholder">
          <span>{frame.title}</span>
        </div>
      )}
    </div>
  );
}
