// Compares a reference image with an actual image and writes every artifact the
// viewer and other tools need: pixelmatch diff, difference blend, heatmap,
// 50% overlay, side-by-side strip and a JSON report with mismatch regions.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import pixelmatch from "pixelmatch";
import { blit, createImage, crop, flatten, pad, resize, saveImage } from "./image.mjs";

const PAD = [255, 0, 255, 255];

/**
 * Brings both images to the same size.
 * fit: "none"   pad the smaller one with magenta (padding counts as mismatch)
 *      "width"  scale the reference to the actual's width, keep aspect, then pad
 *      "stretch" scale the reference to exactly the actual's size
 *      "crop"   crop both to the overlapping top-left area
 */
export function align(reference, actual, fit = "none") {
  let ref = reference;
  let act = actual;
  if (fit === "width" && ref.width !== act.width) {
    ref = resize(ref, act.width, (ref.height * act.width) / ref.width);
  } else if (fit === "stretch") {
    ref = resize(ref, act.width, act.height);
  } else if (fit === "crop") {
    const width = Math.min(ref.width, act.width);
    const height = Math.min(ref.height, act.height);
    ref = crop(ref, { x: 0, y: 0, width, height });
    act = crop(act, { x: 0, y: 0, width, height });
  }
  const width = Math.max(ref.width, act.width);
  const height = Math.max(ref.height, act.height);
  return {
    reference: pad(ref, width, height, PAD),
    actual: pad(act, width, height, PAD),
    width,
    height,
  };
}

/** Absolute per-channel difference, the same as CSS mix-blend-mode: difference. */
export function differenceBlend(a, b) {
  const out = createImage(a.width, a.height);
  for (let i = 0; i < a.data.length; i += 4) {
    out.data[i] = Math.abs(a.data[i] - b.data[i]);
    out.data[i + 1] = Math.abs(a.data[i + 1] - b.data[i + 1]);
    out.data[i + 2] = Math.abs(a.data[i + 2] - b.data[i + 2]);
    out.data[i + 3] = 255;
  }
  return out;
}

export function overlay(a, b, opacity = 0.5) {
  const out = createImage(a.width, a.height);
  for (let i = 0; i < a.data.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      out.data[i + k] = Math.round(a.data[i + k] * (1 - opacity) + b.data[i + k] * opacity);
    }
    out.data[i + 3] = 255;
  }
  return out;
}

function grayscaleFaded(image, alpha = 0.25) {
  const out = createImage(image.width, image.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const y = 0.299 * image.data[i] + 0.587 * image.data[i + 1] + 0.114 * image.data[i + 2];
    const v = Math.round(255 + (y - 255) * alpha);
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
    out.data[i + 3] = 255;
  }
  return out;
}

// Perceptually ordered ramp: transparent → blue → cyan → yellow → red.
const RAMP = [
  [0.0, [37, 99, 235]],
  [0.35, [6, 182, 212]],
  [0.65, [250, 204, 21]],
  [1.0, [239, 68, 68]],
];

function rampColor(t) {
  for (let i = 1; i < RAMP.length; i++) {
    if (t <= RAMP[i][0]) {
      const [t0, c0] = RAMP[i - 1];
      const [t1, c1] = RAMP[i];
      const f = (t - t0) / (t1 - t0);
      return c0.map((c, k) => Math.round(c + (c1[k] - c) * f));
    }
  }
  return RAMP[RAMP.length - 1][1];
}

function boxBlur(values, w, h, radius) {
  const tmp = new Float32Array(values.length);
  const out = new Float32Array(values.length);
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += values[y * w + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / (2 * radius + 1);
      const add = Math.min(w - 1, x + radius + 1);
      const sub = Math.max(0, x - radius);
      sum += values[y * w + add] - values[y * w + sub];
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / (2 * radius + 1);
      const add = Math.min(h - 1, y + radius + 1);
      const sub = Math.max(0, y - radius);
      sum += tmp[add * w + x] - tmp[sub * w + x];
    }
  }
  return out;
}

/**
 * Heatmap of where mismatches concentrate. `magnitude` holds a 0..1 value per
 * pixel. Density is computed at quarter size, blurred twice, then upsampled.
 */
export function heatmap(base, magnitude, { scale = 4, radius = 3 } = {}) {
  const { width, height } = base;
  const w = Math.ceil(width / scale);
  const h = Math.ceil(height / scale);
  let grid = new Float32Array(w * h);
  for (let y = 0; y < height; y++) {
    const gy = Math.floor(y / scale) * w;
    for (let x = 0; x < width; x++) grid[gy + Math.floor(x / scale)] += magnitude[y * width + x];
  }
  for (let i = 0; i < grid.length; i++) grid[i] /= scale * scale;
  grid = boxBlur(boxBlur(grid, w, h, radius), w, h, radius);
  let max = 0;
  for (const v of grid) if (v > max) max = v;
  const out = grayscaleFaded(base, 0.35);
  if (max === 0) return out;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) / scale - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(h - 1, y0 + 1);
    const wy = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) / scale - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(w - 1, x0 + 1);
      const wx = fx - x0;
      const v =
        (grid[y0 * w + x0] * (1 - wx) + grid[y0 * w + x1] * wx) * (1 - wy) +
        (grid[y1 * w + x0] * (1 - wx) + grid[y1 * w + x1] * wx) * wy;
      const t = Math.sqrt(v / max); // sqrt lifts faint areas so they stay visible
      if (t < 0.02) continue;
      const [r, g, b] = rampColor(t);
      const a = Math.min(0.85, 0.25 + t * 0.6);
      const i = (y * width + x) * 4;
      out.data[i] = Math.round(out.data[i] * (1 - a) + r * a);
      out.data[i + 1] = Math.round(out.data[i + 1] * (1 - a) + g * a);
      out.data[i + 2] = Math.round(out.data[i + 2] * (1 - a) + b * a);
    }
  }
  return out;
}

/** Groups flagged pixels into bounding boxes using a coarse cell grid. */
export function findRegions(mask, width, height, { cell = 8, limit = 25 } = {}) {
  const cw = Math.ceil(width / cell);
  const ch = Math.ceil(height / cell);
  const counts = new Uint32Array(cw * ch);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x]) counts[Math.floor(y / cell) * cw + Math.floor(x / cell)]++;
    }
  }
  const seen = new Uint8Array(cw * ch);
  const regions = [];
  const stack = [];
  for (let start = 0; start < counts.length; start++) {
    if (!counts[start] || seen[start]) continue;
    let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1, pixels = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const c = stack.pop();
      const cx = c % cw;
      const cy = (c - cx) / cw;
      pixels += counts[c];
      minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
      minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
      // 8-neighbourhood plus one cell of slack so nearby specks merge.
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= cw || ny >= ch) continue;
          const n = ny * cw + nx;
          if (counts[n] && !seen[n]) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
    }
    const x = minX * cell;
    const y = minY * cell;
    regions.push({
      x,
      y,
      width: Math.min(width, (maxX + 1) * cell) - x,
      height: Math.min(height, (maxY + 1) * cell) - y,
      pixels,
    });
  }
  regions.sort((a, b) => b.pixels - a.pixels);
  return regions.slice(0, limit);
}

/**
 * Compares two decoded images. Returns the artifacts in memory plus a report.
 * options.threshold   pixelmatch colour threshold 0..1 (lower = stricter), default 0.1
 * options.includeAA   count anti-aliasing pixels as mismatches, default false
 * options.fit         see align()
 * options.background  RGB used to flatten transparency, default white
 * options.maxMismatch percent of mismatched pixels allowed for `pass`, default 0.5
 * options.minScore    alternative pass rule: matchScore (100 - mismatch%) must reach it
 */
export function compareImages(referenceInput, actualInput, options = {}) {
  const {
    threshold = 0.1,
    includeAA = false,
    fit = "none",
    background = [255, 255, 255],
    maxMismatch = 0.5,
    minScore,
  } = options;
  const aligned = align(flatten(referenceInput, background), flatten(actualInput, background), fit);
  const { reference, actual, width, height } = aligned;

  const maskImage = createImage(width, height);
  const mismatched = pixelmatch(reference.data, actual.data, maskImage.data, width, height, {
    threshold,
    includeAA,
    diffMask: true,
    diffColor: [255, 0, 0],
    aaColor: [255, 255, 0],
  });

  const total = width * height;
  const mask = new Uint8Array(total);
  const magnitude = new Float32Array(total);
  const diff = grayscaleFaded(actual, 0.25);
  let deltaSum = 0;
  for (let p = 0, i = 0; p < total; p++, i += 4) {
    const d = Math.max(
      Math.abs(reference.data[i] - actual.data[i]),
      Math.abs(reference.data[i + 1] - actual.data[i + 1]),
      Math.abs(reference.data[i + 2] - actual.data[i + 2]),
    );
    deltaSum += d;
    const isDiff = maskImage.data[i + 3] > 0 && maskImage.data[i + 1] === 0;
    const isAA = maskImage.data[i + 3] > 0 && maskImage.data[i + 1] === 255;
    if (isDiff) {
      mask[p] = 1;
      magnitude[p] = Math.max(0.25, d / 255);
      diff.data[i] = 239; diff.data[i + 1] = 68; diff.data[i + 2] = 68;
    } else if (isAA) {
      diff.data[i] = 250; diff.data[i + 1] = 204; diff.data[i + 2] = 21;
    }
  }

  const gap = 8;
  const strip = createImage(width * 3 + gap * 2, height, [24, 24, 27, 255]);
  blit(strip, reference, 0, 0);
  blit(strip, actual, width + gap, 0);
  blit(strip, diff, (width + gap) * 2, 0);

  const mismatchPercent = (mismatched / total) * 100;
  const report = {
    width,
    height,
    referenceSize: { width: referenceInput.width, height: referenceInput.height },
    actualSize: { width: actualInput.width, height: actualInput.height },
    sizeMismatch:
      referenceInput.width !== actualInput.width || referenceInput.height !== actualInput.height,
    fit,
    threshold,
    mismatchedPixels: mismatched,
    totalPixels: total,
    mismatchPercent: Number(mismatchPercent.toFixed(4)),
    matchScore: Number((100 - mismatchPercent).toFixed(4)),
    meanChannelDelta: Number((deltaSum / total).toFixed(3)),
    maxMismatch: minScore == null ? maxMismatch : undefined,
    minScore,
    pass: minScore == null ? mismatchPercent <= maxMismatch : 100 - mismatchPercent >= minScore,
    regions: findRegions(mask, width, height),
  };

  return {
    report,
    images: {
      reference,
      actual,
      diff,
      difference: differenceBlend(reference, actual),
      heatmap: heatmap(actual, magnitude),
      overlay: overlay(reference, actual, 0.5),
      "side-by-side": strip,
    },
  };
}

/** Writes compareImages() output to a directory: <name>.png files + report.json. */
export async function writeComparison(dir, result, meta = {}) {
  await mkdir(dir, { recursive: true });
  await Promise.all(
    Object.entries(result.images).map(([name, image]) => saveImage(join(dir, `${name}.png`), image)),
  );
  const report = { ...meta, ...result.report, createdAt: new Date().toISOString() };
  await writeFile(join(dir, "report.json"), JSON.stringify(report, null, 2) + "\n");
  return report;
}
