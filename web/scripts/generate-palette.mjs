/*
 * Startship palette generator.
 *
 * Writes src/ds/styles/palette.css: twelve-step OKLCH ramps (plus alpha
 * steps) for light and dark. Every ramp shares one lightness curve per mode,
 * so step N reads at the same weight in every hue; only hue and chroma move.
 *
 *   1  canvas        5  pressed bg     9  solid fill
 *   2  subtle bg     6  border         10 solid hover
 *   3  component bg  7  hover border   11 secondary text
 *   4  hover bg      8  strong border  12 primary text
 *
 * Run: npm run generate:palette
 */
import { clampChroma, converter } from "culori";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "src",
  "ds",
  "styles",
  "palette.css",
);

// Lightness per step. Steps 9–10 (solid) default to SOLID below.
const L = {
  light: [
    0.993, 0.982, 0.96, 0.939, 0.917, 0.891, 0.856, 0.798, 0.54, 0.525, 0.522,
    0.297,
  ],
  dark: [
    0.178, 0.213, 0.252, 0.283, 0.312, 0.349, 0.407, 0.497, 0.56, 0.617, 0.771,
    0.949,
  ],
};
// Chroma per step as a share of the hue's solid chroma (step 9).
const SHAPE = {
  light: [
    0.016, 0.041, 0.093, 0.143, 0.196, 0.259, 0.347, 0.496, 1, 0.972, 0.823,
    0.48,
  ],
  dark: [
    0.033, 0.066, 0.132, 0.198, 0.276, 0.364, 0.485, 0.64, 1, 0.96, 0.547,
    0.115,
  ],
};

// Status hues carry a measured chroma per step instead of the shared SHAPE.
const CHROMA = {
  green: {
    light: [
      0.007, 0.014, 0.0281, 0.0421, 0.0585, 0.0772, 0.103, 0.1357, 0.2305, 0.22,
      0.1685, 0.0983,
    ],
    dark: [
      0.007, 0.014, 0.0281, 0.0421, 0.0585, 0.0772, 0.103, 0.1357, 0.234, 0.22,
      0.1685, 0.0983,
    ],
  },
  red: {
    light: [
      0.0044, 0.0114, 0.0258, 0.0401, 0.0555, 0.0745, 0.1015, 0.1501, 0.244,
      0.2372, 0.1872, 0.1092,
    ],
    dark: [
      0.0078, 0.0156, 0.0312, 0.0468, 0.065, 0.0858, 0.1144, 0.1508, 0.2531,
      0.2444, 0.1746, 0.0332,
    ],
  },
  amber: {
    light: [
      0.0067, 0.0135, 0.0269, 0.0404, 0.0561, 0.0741, 0.0988, 0.1302, 0.1727,
      0.166, 0.1234, 0.0702,
    ],
    dark: [
      0.0067, 0.0135, 0.0269, 0.0404, 0.0561, 0.0741, 0.0962, 0.1175, 0.1727,
      0.166, 0.1616, 0.0659,
    ],
  },
  blue: {
    light: [
      0.0037, 0.0094, 0.0212, 0.0325, 0.0446, 0.059, 0.0789, 0.1128, 0.2274,
      0.2211, 0.1872, 0.1092,
    ],
    dark: [
      0.0078, 0.0156, 0.0312, 0.0468, 0.065, 0.0858, 0.1144, 0.1508, 0.2358,
      0.2264, 0.129, 0.0271,
    ],
  },
};

const RAMPS = {
  gray: { h: 0, c: 0, neutral: true },
  green: { h: 145, c: 0.2305 },
  lime: {
    h: 128,
    c: 0.2,
    solid: { light: [0.86, 0.82], dark: [0.88, 0.92] },
    onSolidDark: true,
  },
  blue: { h: 255, c: 0.2274 },
  amber: {
    h: 84.58,
    c: 0.1727,
    solid: { light: [0.8422, 0.795], dark: [0.8422, 0.875] },
    onSolidDark: true,
  },
  red: { h: 18, c: 0.244 },
  violet: { h: 300, c: 0.26 },
  pink: { h: 350, c: 0.2524 },
  orange: { h: 48, c: 0.1671 },
  cyan: { h: 222, c: 0.1321 },
};

// Neutral steps: pure white canvas in light; in dark the canvas (1) sits
// above the secondary canvas (2) and cards lift to 3.
const GRAY = {
  light: { 0: 1, 8: 0.66, 9: 0.616 },
  dark: { 0: 0.24, 1: 0.213, 2: 0.278 },
};

const ALPHA = {
  light: [
    0.01, 0.024, 0.05, 0.075, 0.1, 0.13, 0.17, 0.25, 0.42, 0.47, 0.57, 0.87,
  ],
  dark: [0.02, 0.05, 0.09, 0.12, 0.15, 0.19, 0.24, 0.32, 0.4, 0.44, 0.55, 0.92],
};

const r = (n, d = 4) => Number(n.toFixed(d));
const toRgb = converter("rgb");
const toOklch = converter("oklch");

function color(mode, i, name) {
  const cfg = RAMPS[name];
  let l = L[mode][i];
  if (name === "gray" && GRAY[mode][i] !== undefined) l = GRAY[mode][i];
  if (cfg.solid && (i === 8 || i === 9)) l = cfg.solid[mode][i - 8];
  const c = cfg.neutral
    ? 0
    : CHROMA[name]
      ? CHROMA[name][mode][i]
      : cfg.c * SHAPE[mode][i];
  const clamped = clampChroma({ mode: "oklch", l, c, h: cfg.h }, "oklch", "p3");
  return { mode: "oklch", l: clamped.l, c: clamped.c ?? 0, h: cfg.h };
}
const fmt = ({ l, c, h }, a) =>
  `oklch(${r(l)} ${r(c)} ${r(h, 1)}${a === undefined ? "" : ` / ${a}`})`;

// Alpha step that composites over the canvas to the solid step.
function alphaStep(mode, i, name) {
  const target = toRgb(color(mode, i, name));
  const canvas = toRgb(color(mode, mode === "light" ? 0 : 1, "gray"));
  let a = 0;
  for (const k of ["r", "g", "b"]) {
    const t = Math.min(1, Math.max(0, target[k])),
      b = Math.min(1, Math.max(0, canvas[k]));
    if (Math.abs(t - b) < 1e-6) continue;
    if (t > b) a = Math.max(a, (t - b) / (1 - b));
    else if (t < b) a = Math.max(a, (b - t) / b);
  }
  a = Math.max(0.002, Math.ceil(a * 1000) / 1000);
  const out = { mode: "rgb" };
  for (const k of ["r", "g", "b"]) {
    const t = Math.min(1, Math.max(0, target[k]));
    out[k] = Math.min(1, Math.max(0, (t - canvas[k] * (1 - a)) / a));
  }
  const o = toOklch(out);
  return fmt({ l: o.l, c: o.c ?? 0, h: o.h ?? RAMPS[name].h }, a);
}

function block(mode) {
  const lines = [];
  for (const name of Object.keys(RAMPS)) {
    lines.push(`  /* ${name} */`);
    for (let i = 0; i < 12; i++)
      lines.push(`  --${name}-${i + 1}: ${fmt(color(mode, i, name))};`);
    for (let i = 0; i < 12; i++) {
      const v =
        name === "gray"
          ? mode === "light"
            ? `oklch(0 0 0 / ${ALPHA.light[i]})`
            : `oklch(1 0 0 / ${ALPHA.dark[i]})`
          : alphaStep(mode, i, name);
      lines.push(`  --${name}-a${i + 1}: ${v};`);
    }
    const onSolid = RAMPS[name].onSolidDark
      ? "oklch(0 0 0 / 0.87)"
      : "oklch(1 0 0)";
    if (name !== "gray") lines.push(`  --${name}-contrast: ${onSolid};`);
  }
  return lines.join("\n");
}

const css = `/* GENERATED by scripts/generate-palette.mjs. Do not edit by hand. */

:root,
:root[data-theme="light"] {
${block("light")}
  --black-a6: oklch(0 0 0 / 0.13);
  --black-a8: oklch(0 0 0 / 0.25);
  --white-a3: oklch(1 0 0 / 0.09);
  --white-a4: oklch(1 0 0 / 0.12);
  --white-a6: oklch(1 0 0 / 0.19);
}

:root[data-theme="dark"] {
${block("dark")}
}
`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, css);
console.log("wrote", OUT);
