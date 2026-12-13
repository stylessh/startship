#!/usr/bin/env node
// Compares a reference image with a candidate capture and writes:
//   difference.png  per-channel |ref - candidate| (the "difference" blend mode)
//   heatmap.png     per-pixel change mapped to a cold→hot ramp, over a dimmed reference
//   diffmask.png    pixelmatch output (anti-aliasing aware mismatch mask)
//   overlay.png     50% onion-skin blend of both images
//   side-by-side.png
//   report.json     mismatch score plus the worst regions on a grid
//   index.html      interactive viewer (swipe, onion, difference, heatmap)
//
// Usage: node tools/pixel/compare.mjs <reference.png> <candidate.png> [--out dir]
//        [--threshold 0.1] [--cell 32] [--bg 255,255,255] [--name label]
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { readPng, writePng, padTo, flatten, blank } from "./png.mjs";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    threshold: { type: "string", default: "0.1" },
    cell: { type: "string", default: "32" },
    bg: { type: "string", default: "255,255,255" },
    name: { type: "string" },
  },
});

if (positionals.length !== 2) {
  console.error("usage: compare.mjs <reference.png> <candidate.png> [--out dir]");
  process.exit(2);
}

const [refPath, candPath] = positionals;
const name = values.name ?? path.basename(candPath, path.extname(candPath));
const outDir = values.out ?? path.join("design", "pixel-reports", name);
const threshold = Number(values.threshold);
const cell = Number(values.cell);
const bg = values.bg.split(",").map(Number);
fs.mkdirSync(outDir, { recursive: true });

const refRaw = readPng(refPath);
const candRaw = readPng(candPath);
const width = Math.max(refRaw.width, candRaw.width);
const height = Math.max(refRaw.height, candRaw.height);
const ref = flatten(padTo(refRaw, width, height), bg);
const cand = flatten(padTo(candRaw, width, height), bg);
const total = width * height;

// pixelmatch mask: counts pixels a person would see as different.
const mask = new PNG({ width, height });
const mismatched = pixelmatch(ref.data, cand.data, mask.data, width, height, {
  threshold,
  includeAA: false,
  alpha: 0.15,
  diffColor: [255, 40, 90],
  aaColor: [255, 200, 0],
});

// Difference blend and per-pixel delta (0..1, perceptual luma weights).
const difference = new PNG({ width, height });
const delta = new Float32Array(total);
let deltaSum = 0;
for (let p = 0, i = 0; p < total; p++, i += 4) {
  const dr = Math.abs(ref.data[i] - cand.data[i]);
  const dg = Math.abs(ref.data[i + 1] - cand.data[i + 1]);
  const db = Math.abs(ref.data[i + 2] - cand.data[i + 2]);
  difference.data[i] = dr;
  difference.data[i + 1] = dg;
  difference.data[i + 2] = db;
  difference.data[i + 3] = 255;
  const d = (0.299 * dr + 0.587 * dg + 0.114 * db) / 255;
  delta[p] = d;
  deltaSum += d;
}

// Heatmap: blur the delta field at quarter size so clusters of small errors
// (a 1px border, a shifted baseline) read as a region, then color it.
const qw = Math.ceil(width / 4);
const qh = Math.ceil(height / 4);
let quarter = new Float32Array(qw * qh);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const q = (y >> 2) * qw + (x >> 2);
    quarter[q] = Math.max(quarter[q], delta[y * width + x]);
  }
}
quarter = boxBlur(boxBlur(quarter, qw, qh, 2), qw, qh, 2);
let qMax = 0;
for (const v of quarter) qMax = Math.max(qMax, v);
const heat = new PNG({ width, height });
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const v = qMax > 0 ? quarter[(y >> 2) * qw + (x >> 2)] / qMax : 0;
    const luma = (ref.data[i] * 0.299 + ref.data[i + 1] * 0.587 + ref.data[i + 2] * 0.114) | 0;
    const base = 40 + luma * 0.25;
    const [hr, hg, hb] = ramp(v);
    const a = Math.min(1, v * 1.4);
    heat.data[i] = base * (1 - a) + hr * a;
    heat.data[i + 1] = base * (1 - a) + hg * a;
    heat.data[i + 2] = base * (1 - a) + hb * a;
    heat.data[i + 3] = 255;
  }
}

// Onion overlay and side by side.
const overlay = new PNG({ width, height });
for (let i = 0; i < overlay.data.length; i++) {
  overlay.data[i] = (ref.data[i] + cand.data[i]) >> 1;
}
const gap = 16;
const side = blank(width * 2 + gap, height, [127, 127, 127, 255]);
PNG.bitblt(ref, side, 0, 0, width, height, 0, 0);
PNG.bitblt(cand, side, 0, 0, width, height, width + gap, 0);

// Grid regions ranked by mean change, so fixes can start at the worst area.
const cols = Math.ceil(width / cell);
const rows = Math.ceil(height / cell);
const regions = [];
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    let sum = 0;
    let n = 0;
    let off = 0;
    for (let y = r * cell; y < Math.min(height, (r + 1) * cell); y++) {
      for (let x = c * cell; x < Math.min(width, (c + 1) * cell); x++) {
        const d = delta[y * width + x];
        sum += d;
        n++;
        if (d > 0.1) off++;
      }
    }
    if (off > 0) regions.push({ x: c * cell, y: r * cell, w: cell, h: cell, meanDelta: +(sum / n).toFixed(4), changed: off });
  }
}
regions.sort((a, b) => b.meanDelta - a.meanDelta);

const report = {
  name,
  reference: path.resolve(refPath),
  candidate: path.resolve(candPath),
  size: { reference: [refRaw.width, refRaw.height], candidate: [candRaw.width, candRaw.height], sameSize: refRaw.width === candRaw.width && refRaw.height === candRaw.height },
  mismatchedPixels: mismatched,
  mismatchPercent: +((mismatched / total) * 100).toFixed(3),
  meanDeltaPercent: +((deltaSum / total) * 100).toFixed(3),
  matchScore: +(100 - (mismatched / total) * 100).toFixed(2),
  threshold,
  worstRegions: regions.slice(0, 12),
};

const files = {
  reference: "reference.png",
  candidate: "candidate.png",
  difference: "difference.png",
  heatmap: "heatmap.png",
  diffmask: "diffmask.png",
  overlay: "overlay.png",
  sideBySide: "side-by-side.png",
};
writePng(path.join(outDir, files.reference), ref);
writePng(path.join(outDir, files.candidate), cand);
writePng(path.join(outDir, files.difference), difference);
writePng(path.join(outDir, files.heatmap), heat);
writePng(path.join(outDir, files.diffmask), mask);
writePng(path.join(outDir, files.overlay), overlay);
writePng(path.join(outDir, files.sideBySide), side);
fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(outDir, "index.html"), viewer(report, files, width, height));

console.log(`${name}: match ${report.matchScore}% (${mismatched} px differ, mean delta ${report.meanDeltaPercent}%)`);
if (!report.size.sameSize) console.log(`  size differs: reference ${refRaw.width}x${refRaw.height}, candidate ${candRaw.width}x${candRaw.height}`);
for (const r of report.worstRegions.slice(0, 5)) console.log(`  hot region at ${r.x},${r.y} (${r.w}x${r.h}) mean delta ${(r.meanDelta * 100).toFixed(1)}%`);
console.log(`  report: ${path.join(outDir, "index.html")}`);

function boxBlur(src, w, h, radius) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const xx = x + k;
        if (xx >= 0 && xx < w) { s += src[y * w + xx]; n++; }
      }
      tmp[y * w + x] = s / n;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0;
      for (let k = -radius; k <= radius; k++) {
        const yy = y + k;
        if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; }
      }
      out[y * w + x] = s / n;
    }
  }
  return out;
}

// Blue → cyan → yellow → red.
function ramp(t) {
  const stops = [
    [0, [30, 60, 200]],
    [0.35, [0, 200, 220]],
    [0.65, [255, 220, 0]],
    [1, [255, 30, 60]],
  ];
  for (let s = 1; s < stops.length; s++) {
    const [t1, c1] = stops[s];
    const [t0, c0] = stops[s - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return c0.map((v, j) => v + (c1[j] - v) * k);
    }
  }
  return stops.at(-1)[1];
}

function viewer(report, f, w, h) {
  const regions = JSON.stringify(report.worstRegions);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${report.name} · pixel diff</title>
<style>
:root{color-scheme:dark;font:13px/1.4 ui-sans-serif,system-ui,sans-serif;background:#0a0a0a;color:#ededed}
header{position:sticky;top:0;z-index:2;display:flex;gap:16px;align-items:center;padding:10px 16px;background:#111;border-bottom:1px solid #222}
h1{font-size:13px;margin:0;font-weight:600}.score{font-variant-numeric:tabular-nums;color:#a1a1a1}
.tabs{display:flex;gap:2px;background:#1a1a1a;border-radius:8px;padding:2px}
.tabs button{all:unset;cursor:pointer;padding:4px 10px;border-radius:6px;color:#a1a1a1}
.tabs button[aria-pressed=true]{background:#2a2a2a;color:#fff}
label{display:flex;gap:6px;align-items:center;color:#a1a1a1}
main{padding:24px;overflow:auto}
.stage{position:relative;width:${w}px;height:${h}px;transform-origin:0 0}
.stage img{position:absolute;inset:0;width:${w}px;height:${h}px;image-rendering:pixelated}
.box{position:absolute;outline:1px solid #ff2a5a;background:#ff2a5a22;pointer-events:none}
.swipe-line{position:absolute;top:0;bottom:0;width:1px;background:#ff2a5a}
kbd{font:11px ui-monospace,monospace;padding:1px 4px;border:1px solid #333;border-radius:4px;color:#a1a1a1}
</style></head><body>
<header><h1>${report.name}</h1><span class="score">match ${report.matchScore}% · ${report.mismatchedPixels} px · mean Δ ${report.meanDeltaPercent}%</span>
<div class="tabs" id="modes"></div>
<label>mix <input id="mix" type="range" min="0" max="100" value="50"></label>
<label>zoom <input id="zoom" type="range" min="25" max="400" value="100"></label>
<label><input id="boxes" type="checkbox"> hot regions</label>
<span><kbd>1</kbd>–<kbd>7</kbd> modes · <kbd>space</kbd> flip</span></header>
<main><div class="stage" id="stage"></div></main>
<script>
const f=${JSON.stringify(f)};const regions=${regions};
const modes=["swipe","onion","difference","heatmap","mask","reference","candidate"];
let mode="swipe",flip=false;const stage=document.getElementById("stage"),mix=document.getElementById("mix");
const tabs=document.getElementById("modes");
modes.forEach((m,i)=>{const b=document.createElement("button");b.textContent=m;b.onclick=()=>set(m);tabs.append(b)});
function img(src,style=""){return '<img src="'+src+'" style="'+style+'">'}
function render(){
  const v=mix.value/100;let h="";
  if(mode==="swipe"){const x=${w}*v;h=img(f.reference)+img(f.candidate,"clip-path:inset(0 0 0 "+x+"px)")+'<div class="swipe-line" style="left:'+x+'px"></div>'}
  else if(mode==="onion")h=img(f.reference)+img(f.candidate,"opacity:"+v);
  else if(mode==="difference")h=img(f.reference)+img(f.candidate,"mix-blend-mode:difference");
  else if(mode==="heatmap")h=img(f.heatmap);
  else if(mode==="mask")h=img(f.diffmask);
  else h=img(flip?(mode==="reference"?f.candidate:f.reference):f[mode]);
  if(document.getElementById("boxes").checked)h+=regions.map(r=>'<div class="box" style="left:'+r.x+'px;top:'+r.y+'px;width:'+r.w+'px;height:'+r.h+'px"></div>').join("");
  stage.innerHTML=h;[...tabs.children].forEach(b=>b.setAttribute("aria-pressed",b.textContent===mode));
}
function set(m){mode=m;render()}
mix.oninput=render;document.getElementById("boxes").onchange=render;
document.getElementById("zoom").oninput=e=>stage.style.transform="scale("+e.target.value/100+")";
addEventListener("keydown",e=>{const n=+e.key;if(n>=1&&n<=modes.length)set(modes[n-1]);if(e.code==="Space"){e.preventDefault();flip=!flip;if(mode==="reference"||mode==="candidate")render();else set(mode==="reference"?"candidate":"reference")}});
render();
</script></body></html>`;
}
