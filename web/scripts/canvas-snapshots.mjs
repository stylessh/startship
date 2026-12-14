#!/usr/bin/env node
/**
 * Capture every canvas frame to PNG, for pixel diffs and quick review.
 *
 *   npm run dev                       # in another terminal
 *   node scripts/canvas-snapshots.mjs [--out dir] [--filter text] [--theme light]
 *                                     [--base http://localhost:5173] [--scale 1]
 *
 * Needs Playwright (`npm i -D playwright && npx playwright install chromium`)
 * unless one is already resolvable. Reports API calls a frame made that no
 * mock answered, so new pages can be given fixtures.
 */
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(" ")
    .split("--")
    .filter(Boolean)
    .map((part) => {
      const [key, ...rest] = part.trim().split(" ");
      return [key, rest.join(" ") || "true"];
    }),
);
const base = args.base || "http://localhost:5173";
const out = path.resolve(args.out || "canvas-snapshots");
const theme = args.theme || "dark";
const scale = Number(args.scale || 1);

let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)("playwright"));
} catch {
  console.error(
    "Playwright is not installed. Run: npm i -D playwright && npx playwright install chromium",
  );
  process.exit(1);
}

// PIXEL_CHROMIUM points at a Chrome/Chromium binary when Playwright's own
// download is missing or a different version (same switch as tools/pixel).
const browser = await chromium.launch(
  process.env.PIXEL_CHROMIUM
    ? { executablePath: process.env.PIXEL_CHROMIUM }
    : {},
);
const board = await browser.newPage();
await board.goto(`${base}/canvas.html`);
await board.waitForFunction(() => Array.isArray(window.__canvasFrames));
let frames = await board.evaluate(() => window.__canvasFrames);
await board.close();
if (args.filter)
  frames = frames.filter((f) =>
    `${f.key} ${f.title}`.toLowerCase().includes(args.filter.toLowerCase()),
  );

await mkdir(out, { recursive: true });
const misses = new Map();
let failed = 0;
for (const frame of frames) {
  const page = await browser.newPage({
    viewport: { width: frame.width, height: frame.height },
    deviceScaleFactor: scale,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    const text = m.text();
    const miss = text.match(/^\[canvas\] unmocked request: (.*)$/);
    if (miss) misses.set(miss[1], [...(misses.get(miss[1]) || []), frame.key]);
  });
  const url = new URL(frame.url, base);
  url.searchParams.set("theme", theme);
  await page.goto(url.href);
  const ready = await page
    .waitForSelector("html[data-canvas-ready]", { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  await page.waitForTimeout(300);
  const file = path.join(out, `${frame.key.replaceAll("/", "__")}.png`);
  await page.screenshot({ path: file });
  const status = errors.length ? "error" : ready ? "ok" : "timeout";
  if (status !== "ok") failed++;
  console.log(
    `${status.padEnd(7)} ${frame.key}${errors.length ? `  ${errors[0]}` : ""}`,
  );
  await page.close();
}
await browser.close();
if (misses.size) {
  console.log("\nUnmocked requests:");
  for (const [request, keys] of misses)
    console.log(
      `  ${request}  (${[...new Set(keys)].length} frames, e.g. ${keys[0]})`,
    );
}
console.log(`\n${frames.length} frames → ${out}`);
process.exit(failed ? 1 : 0);
