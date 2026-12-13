#!/usr/bin/env node
// Captures every entry in a manifest and compares it with its reference image.
// Fails (exit 1) when an entry with `minScore` scores below it.
//
// Manifest (default design/pixel.manifest.json):
// { "baseUrl": "http://localhost:5173", "viewport": [1440, 900], "dpr": 1,
//   "entries": [ { "name": "deploy-header", "path": "/canvas/deployment/ready",
//     "selector": "[data-canvas-frame]", "reference": "design/references/vercel/deploy-header.png",
//     "minScore": 97 } ] }
//
// Usage: node tools/pixel/check.mjs [manifest] [--only name] [--base http://...]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { capture, closeBrowser } from "./lib.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: "string" }, base: { type: "string" } },
});
const manifestPath = positionals[0] ?? "design/pixel.manifest.json";
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const base = values.base ?? manifest.baseUrl ?? "http://localhost:5173";
const [vw, vh] = manifest.viewport ?? [1440, 900];
const entries = manifest.entries.filter((e) => !values.only || e.name === values.only);
const results = [];

for (const e of entries) {
  const shot = path.join("design", "pixel-captures", `${e.name}.png`);
  await capture({
    url: new URL(e.path, base).toString(),
    out: shot,
    selector: e.selector,
    width: e.viewport?.[0] ?? vw,
    height: e.viewport?.[1] ?? vh,
    dpr: e.dpr ?? manifest.dpr ?? 1,
    wait: e.wait ?? e.selector,
    hide: e.hide,
    scheme: e.scheme ?? manifest.scheme ?? "dark",
  });
  if (!e.reference || !fs.existsSync(e.reference)) {
    console.log(`${e.name}: captured ${shot} (no reference yet)`);
    continue;
  }
  const outDir = path.join("design", "pixel-reports", e.name);
  execFileSync(process.execPath, [path.join(here, "compare.mjs"), e.reference, shot, "--out", outDir, "--name", e.name], { stdio: "inherit" });
  const report = JSON.parse(fs.readFileSync(path.join(outDir, "report.json"), "utf8"));
  results.push({ name: e.name, score: report.matchScore, minScore: e.minScore, report: path.join(outDir, "index.html") });
}
await closeBrowser();

fs.mkdirSync(path.join("design", "pixel-reports"), { recursive: true });
fs.writeFileSync(path.join("design", "pixel-reports", "summary.json"), JSON.stringify(results, null, 2));
const failed = results.filter((r) => r.minScore != null && r.score < r.minScore);
for (const r of failed) console.error(`FAIL ${r.name}: ${r.score}% < ${r.minScore}%`);
process.exit(failed.length ? 1 : 0);
