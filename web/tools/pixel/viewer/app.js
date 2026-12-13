// pixel viewer: browses design/pixel-reports and lets you inspect one report
// in seven modes. No build step, no dependencies.
const MODES = [
  { id: "side", label: "Side by side" },
  { id: "swipe", label: "Swipe", mix: "Position" },
  { id: "onion", label: "Onion", mix: "Opacity" },
  { id: "difference", label: "Difference", mix: "Gain" },
  { id: "blink", label: "Blink" },
  { id: "heatmap", label: "Heatmap" },
  { id: "mask", label: "Mask" },
];
const ZOOMS = ["fit", 0.5, 1, 2, 4, 8];

const $ = (id) => document.getElementById(id);
const state = {
  index: { runs: [] },
  run: null,
  report: null,
  mode: "side",
  zoom: "fit",
  mix: { swipe: 50, onion: 50, difference: 25 },
  showRegions: true,
  activeRegion: -1,
  peek: false,
  pixels: null,
};
let blinkTimer;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "style") Object.assign(node.style, v);
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== false) node.setAttribute(k, v === true ? "" : v);
  }
  node.append(...children.flat().filter((c) => c != null));
  return node;
}

function url(file) {
  return `/reports/${encodeURIComponent(state.run.name)}/${file}?v=${encodeURIComponent(state.report.createdAt)}`;
}

// ---------- data ----------

async function fetchJson(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function loadIndex() {
  try {
    const index = await fetchJson("/reports/index.json");
    const changed = index.updatedAt !== state.index.updatedAt;
    state.index = index;
    return changed;
  } catch {
    return false;
  }
}

async function selectRun(name, { keepView = false } = {}) {
  const run = state.index.runs.find((r) => r.name === name) ?? state.index.runs[0];
  if (!run) return render();
  state.run = run;
  state.report = await fetchJson(`/reports/${encodeURIComponent(run.name)}/report.json`);
  if (!keepView) state.activeRegion = -1;
  history.replaceState(null, "", `#${encodeURIComponent(run.name)}/${state.mode}`);
  await loadPixels();
  render();
}

function loadImage(src) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => fail(new Error(`failed to load ${src}`));
    img.src = src;
  });
}

async function loadPixels() {
  const [ref, act] = await Promise.all([loadImage(url("reference.png")), loadImage(url("actual.png"))]);
  const read = (img) => {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, c.width, c.height);
  };
  state.pixels = { reference: read(ref), actual: read(act) };
}

// ---------- rendering ----------

function scale() {
  if (state.zoom !== "fit" || !state.report) return state.zoom;
  const wrap = $("stage-wrap");
  const frames = state.mode === "side" ? 2 : 1;
  const available = (wrap.clientWidth - 64 - (frames - 1) * 24) / frames;
  const availableH = wrap.clientHeight - 64 - 20;
  return Math.min(1, available / state.report.width, availableH / state.report.height);
}

function renderSidebar() {
  const query = $("search").value.trim().toLowerCase();
  const runs = state.index.runs.filter((r) => !query || r.name.toLowerCase().includes(query));
  $("run-count").textContent = state.index.runs.length || "";
  const groups = new Map();
  for (const r of runs) {
    const g = r.group ?? "";
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  }
  $("runs").replaceChildren(
    ...[...groups].flatMap(([group, items]) => [
      group ? el("div", { class: "group-label" }, group) : null,
      ...items.map((r) =>
        el(
          "button",
          {
            class: "run",
            "aria-current": state.run?.name === r.name ? "true" : "false",
            onclick: () => selectRun(r.name),
          },
          el("span", { class: `dot ${r.pass ? "" : "fail"}` }),
          el("span", { class: "name", title: r.name }, r.name),
          el("span", { class: "pct" }, `${(r.matchScore ?? 100 - r.mismatchPercent).toFixed(1)}`),
        ),
      ),
    ]),
  );
}

function renderToolbar() {
  $("modes").replaceChildren(
    ...MODES.map((m, i) =>
      el(
        "button",
        { role: "tab", "aria-selected": String(state.mode === m.id), onclick: () => setMode(m.id) },
        m.label,
        el("span", { class: "k" }, String(i + 1)),
      ),
    ),
  );
  $("zooms").replaceChildren(
    ...ZOOMS.map((z) =>
      el(
        "button",
        { "aria-selected": String(state.zoom === z), onclick: () => setZoom(z) },
        z === "fit" ? "Fit" : `${z * 100}%`,
      ),
    ),
  );
  const mode = MODES.find((m) => m.id === state.mode);
  $("mix-control").hidden = !mode.mix;
  if (mode.mix) {
    $("mix-label").textContent = mode.mix;
    $("mix").value = state.mix[mode.id];
    $("mix-value").textContent = mode.id === "difference" ? `×${gain().toFixed(1)}` : `${state.mix[mode.id]}%`;
  }
  $("regions-toggle").setAttribute("aria-pressed", String(state.showRegions));
}

function gain() {
  // 0..100 → ×1..×32 on a log scale so 1-unit colour drift becomes visible.
  return Math.pow(32, state.mix.difference / 100);
}

function frame(label, s, layers, extraClass = "") {
  const { width, height } = state.report;
  const node = el(
    "div",
    { class: `frame ${extraClass}`, style: { width: `${width * s}px`, height: `${height * s}px` } },
    el("div", { class: "frame-label" }, label),
    ...layers,
  );
  if (state.showRegions && !["heatmap"].includes(state.mode)) {
    state.report.regions.forEach((r, i) => {
      node.append(
        el(
          "div",
          {
            class: `region-box ${i === state.activeRegion ? "active" : ""}`,
            style: { left: `${r.x * s}px`, top: `${r.y * s}px`, width: `${r.width * s}px`, height: `${r.height * s}px` },
          },
          i === state.activeRegion || i < 9 ? el("span", {}, String(i + 1)) : null,
        ),
      );
    });
  }
  node.addEventListener("mousemove", (e) => onHover(e, node, s));
  node.addEventListener("mouseleave", () => clearHover(node));
  return node;
}

function img(file, cls = "", style = {}) {
  return el("img", { src: url(file), class: cls, alt: "", draggable: "false", style });
}

function renderStage() {
  clearInterval(blinkTimer);
  const stage = $("stage");
  if (!state.report) {
    stage.hidden = true;
    $("empty").hidden = false;
    return;
  }
  $("empty").hidden = true;
  stage.hidden = false;
  const s = scale();
  stage.classList.toggle("pixelated", s >= 2);
  const peek = state.peek;
  let frames;
  switch (state.mode) {
    case "side":
      frames = [frame("Reference", s, [img("reference.png")]), frame("Actual", s, [img("actual.png")])];
      break;
    case "swipe": {
      const p = state.mix.swipe;
      const f = frame("Reference ◂ ▸ Actual", s, [
        img("reference.png"),
        img("actual.png", "top", { clipPath: `inset(0 0 0 ${p}%)`, visibility: peek ? "hidden" : "visible" }),
        el("div", { class: "swipe-handle", style: { left: `${p}%` } }),
      ]);
      f.addEventListener("mousemove", (e) => {
        if (!e.buttons) return;
        state.mix.swipe = Math.round(Math.max(0, Math.min(100, (e.offsetX / f.clientWidth) * 100)));
        render();
      });
      f.addEventListener("mousedown", (e) => {
        state.mix.swipe = Math.round((e.offsetX / f.clientWidth) * 100);
        render();
      });
      frames = [f];
      break;
    }
    case "onion":
      frames = [
        frame(`Actual at ${state.mix.onion}% over reference`, s, [
          img("reference.png"),
          img("actual.png", "top", { opacity: peek ? 0 : state.mix.onion / 100 }),
        ]),
      ];
      break;
    case "difference": {
      const blend = el(
        "div",
        { class: "blend", style: { filter: peek ? "" : `brightness(${gain()})` } },
        img("reference.png"),
        img("actual.png", "top", { visibility: peek ? "hidden" : "visible" }),
      );
      frames = [frame(`Difference ×${gain().toFixed(1)} (black = identical)`, s, [blend])];
      break;
    }
    case "blink": {
      const top = img("actual.png", "top");
      const f = frame("Actual", s, [img("reference.png"), top]);
      const label = f.querySelector(".frame-label");
      let on = true;
      blinkTimer = setInterval(() => {
        on = !on;
        top.style.visibility = on ? "visible" : "hidden";
        label.textContent = on ? "Actual" : "Reference";
      }, 500);
      frames = [f];
      break;
    }
    case "heatmap":
      frames = [frame("Mismatch density", s, [img(peek ? "reference.png" : "heatmap.png")])];
      break;
    case "mask":
      frames = [frame("pixelmatch: red = mismatch, yellow = anti-aliasing", s, [img(peek ? "reference.png" : "diff.png")])];
      break;
  }
  stage.replaceChildren(...frames);
}

function renderInspector() {
  const r = state.report;
  if (!r) return;
  $("title").textContent = r.name;
  $("description").textContent = r.description ?? "";
  $("score").replaceChildren(
    el("strong", {}, `${r.matchScore.toFixed(2)}%`),
    el("span", { class: "muted" }, "match"),
    el("span", { class: `badge ${r.pass ? "pass" : "fail"}` }, r.pass ? "pass" : "fail"),
  );
  const rule = r.minScore != null ? `≥ ${r.minScore}%` : `≤ ${r.maxMismatch}% off`;
  const rows = [
    ["Mismatched", `${r.mismatchedPixels.toLocaleString()} px`],
    ["Mismatch", `${r.mismatchPercent.toFixed(3)}%`],
    ["Mean Δ", `${r.meanChannelDelta} / 255`],
    ["Pass rule", rule],
    ["Threshold", String(r.threshold)],
    ["Compared", `${r.width}×${r.height}`],
    ["Reference", `${r.referenceSize.width}×${r.referenceSize.height}`, r.sizeMismatch],
    ["Actual", `${r.actualSize.width}×${r.actualSize.height}`, r.sizeMismatch],
    ["Fit", r.fit],
    ["Captured", new Date(r.createdAt).toLocaleString()],
  ];
  $("stats").replaceChildren(
    ...rows.flatMap(([k, v, warn]) => [el("dt", {}, k), el("dd", { class: warn ? "warn" : "" }, v)]),
  );
  $("region-count").textContent = r.regions.length ? `· ${r.regions.length}` : "";
  $("region-list").replaceChildren(
    ...(r.regions.length
      ? r.regions.map((g, i) =>
          el(
            "li",
            {},
            el(
              "button",
              { class: i === state.activeRegion ? "active" : "", onclick: () => focusRegion(i) },
              el("span", {}, `${i + 1}. ${g.x},${g.y}  ${g.width}×${g.height}`),
              el("span", {}, `${g.pixels}px`),
            ),
          ),
        )
      : [el("li", { class: "muted" }, "No mismatches.")]),
  );
}

function render() {
  renderSidebar();
  renderToolbar();
  renderStage();
  renderInspector();
}

// ---------- pixel loupe ----------

const hex = (d, i) => "#" + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");

function onHover(e, node, s) {
  if (!state.pixels || e.target.closest(".frame") !== node) return;
  const rect = node.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / s);
  const y = Math.floor((e.clientY - rect.top) / s);
  const { reference, actual } = state.pixels;
  if (x < 0 || y < 0 || x >= reference.width || y >= reference.height) return;
  let cross = node.querySelector(".crosshair");
  if (!cross) node.append((cross = el("div", { class: "crosshair" })));
  Object.assign(cross.style, { left: `${x * s}px`, top: `${y * s}px`, width: `${Math.max(1, s)}px`, height: `${Math.max(1, s)}px` });

  const i = (y * reference.width + x) * 4;
  const delta = Math.max(...[0, 1, 2].map((k) => Math.abs(reference.data[i + k] - actual.data[i + k])));
  const R = 7; // neighbourhood radius
  const size = R * 2 + 1;
  const canvas = el("canvas", { width: size * 2 + 1, height: size });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [img, ox] of [[reference, 0], [actual, size + 1]]) {
    const patch = ctx.createImageData(size, size);
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const sx = x + px - R;
        const sy = y + py - R;
        const o = (py * size + px) * 4;
        if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) continue;
        const j = (sy * img.width + sx) * 4;
        patch.data.set(img.data.subarray(j, j + 4), o);
      }
    }
    ctx.putImageData(patch, ox, 0);
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + R + 0.5 - 0.5, R, 1, 1);
  }
  const row = (label, color) =>
    el("div", { class: "row" }, el("span", { class: "muted" }, label), el("span", { class: "sw", style: { background: color } }), el("code", {}, color));
  $("loupe").replaceChildren(
    canvas,
    el("div", { class: "row" }, el("span", { class: "muted" }, "Position"), el("span"), el("code", {}, `${x}, ${y}`)),
    row("Reference", hex(reference.data, i)),
    row("Actual", hex(actual.data, i)),
    el("div", { class: "row" }, el("span", { class: "muted" }, "Δ max"), el("span"), el("code", { style: { color: delta ? "var(--warn)" : "var(--pass)" } }, `${delta}`)),
  );
}

function clearHover(node) {
  node.querySelector(".crosshair")?.remove();
}

// ---------- actions ----------

function setMode(id) {
  state.mode = id;
  if (state.run) history.replaceState(null, "", `#${encodeURIComponent(state.run.name)}/${id}`);
  render();
}

function setZoom(z) {
  const wrap = $("stage-wrap");
  const before = scale();
  const cx = (wrap.scrollLeft + wrap.clientWidth / 2) / before;
  const cy = (wrap.scrollTop + wrap.clientHeight / 2) / before;
  state.zoom = z;
  render();
  const after = scale();
  wrap.scrollLeft = cx * after - wrap.clientWidth / 2;
  wrap.scrollTop = cy * after - wrap.clientHeight / 2;
}

function stepZoom(dir) {
  const current = scale();
  const steps = ZOOMS.filter((z) => z !== "fit");
  const next = dir > 0 ? steps.find((z) => z > current + 1e-6) : [...steps].reverse().find((z) => z < current - 1e-6);
  if (next) setZoom(next);
}

function focusRegion(i) {
  const r = state.report.regions[i];
  state.activeRegion = i;
  const wrap = $("stage-wrap");
  if (state.mode === "side") state.mode = "difference";
  const fitZoom = Math.min(wrap.clientWidth / (r.width + 80), wrap.clientHeight / (r.height + 80));
  state.zoom = ZOOMS.filter((z) => z !== "fit" && z <= Math.max(1, fitZoom)).pop() ?? 1;
  render();
  const s = scale();
  const stage = $("stage");
  wrap.scrollLeft = stage.offsetLeft + (r.x + r.width / 2) * s - wrap.clientWidth / 2;
  wrap.scrollTop = stage.offsetTop + (r.y + r.height / 2) * s - wrap.clientHeight / 2;
}

function stepRun(dir) {
  const runs = state.index.runs;
  if (!runs.length) return;
  const at = runs.findIndex((r) => r.name === state.run?.name);
  selectRun(runs[(at + dir + runs.length) % runs.length].name);
}

$("mix").addEventListener("input", (e) => {
  const mode = MODES.find((m) => m.id === state.mode);
  if (!mode.mix) return;
  state.mix[mode.id] = Number(e.target.value);
  render();
});
$("search").addEventListener("input", renderSidebar);
$("regions-toggle").addEventListener("click", () => {
  state.showRegions = !state.showRegions;
  render();
});
window.addEventListener("resize", () => state.zoom === "fit" && renderStage());

window.addEventListener("keydown", (e) => {
  if (e.target.matches("input[type=search]")) return;
  const n = Number(e.key);
  if (n >= 1 && n <= MODES.length) setMode(MODES[n - 1].id);
  else if (e.key === "j" || e.key === "ArrowDown") stepRun(1);
  else if (e.key === "k" || e.key === "ArrowUp") stepRun(-1);
  else if (e.key === "+" || e.key === "=") stepZoom(1);
  else if (e.key === "-") stepZoom(-1);
  else if (e.key === "0") setZoom("fit");
  else if (e.key === "r") $("regions-toggle").click();
  else if (e.key === " " && !state.peek) {
    e.preventDefault();
    state.peek = true;
    renderStage();
  } else return;
  e.preventDefault();
});
window.addEventListener("keyup", (e) => {
  if (e.key === " ") {
    state.peek = false;
    renderStage();
  }
});

// ---------- boot + live reload ----------

async function boot() {
  const [name, mode] = decodeURIComponent(location.hash.slice(1)).split("/");
  if (MODES.some((m) => m.id === mode)) state.mode = mode;
  await loadIndex();
  if (state.index.runs.length) await selectRun(name);
  else render();
  setInterval(async () => {
    if (!(await loadIndex())) return;
    const fresh = state.index.runs.find((r) => r.name === state.run?.name);
    if (!state.run || (fresh && fresh.createdAt !== state.report?.createdAt)) await selectRun(state.run?.name, { keepView: true });
    else renderSidebar();
  }, 1500);
}
boot();
