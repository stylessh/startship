#!/usr/bin/env node
// pixel: capture, compare and inspect UI screenshots for pixel-perfect porting.
// Run `node tools/pixel/pixel.mjs help` (or `npm run pixel -- help`) from web/.
import { join, basename, extname } from "node:path";
import { parseArgs } from "node:util";
import { capture, closeBrowser } from "./capture.mjs";
import { compareImages, writeComparison } from "./compare.mjs";
import { crop, loadImage, resize, saveImage } from "./image.mjs";
import {
  DEFAULT_CAPTURES, DEFAULT_MANIFEST, DEFAULT_REPORTS, formatLine, runManifest, summarize, updateIndex,
} from "./run.mjs";
import { serve } from "./serve.mjs";

const HELP = `pixel <command> [options]

  capture   Screenshot a page or element
            --url <url> | --path <path> [--base http://localhost:5173]
            --selector <css>   element to capture (default: viewport)
            --out <file.png>   default design/pixel-captures/capture.png
            --viewport 1440x900  --dpr 1  --scheme dark|light  --full-page
            --wait <css>  --delay <ms>  --hide <css>…  --mask <css>…

  compare   Compare a reference with an actual image
            <reference.png|url> <actual.png|url>
            --name <name>      report folder name (default: actual's file name)
            --out <dir>        default design/pixel-reports/<name>
            --threshold 0.1    per-pixel colour tolerance, 0 = exact
            --fit none|width|stretch|crop   how to align different sizes
            --crop-ref x,y,w,h   --scale-ref <n>   crop/scale the reference first
            --min-score <0-100>  --strict (exit 1 when the score misses it)
            --include-aa       count anti-aliased pixels as mismatches

  check     Run every entry in a manifest, exit 1 if any fails
            [manifest]         default ${DEFAULT_MANIFEST}
            --only <name>      entries whose name contains this
            --accept           overwrite file references with new captures

  view      Open the viewer for every report
            --port 4477  --reports ${DEFAULT_REPORTS}  --host 127.0.0.1
`;

function list(value) {
  return value === undefined ? [] : [].concat(value);
}

function parseRect(value) {
  const [x, y, width, height] = value.split(",").map(Number);
  if ([x, y, width, height].some(Number.isNaN)) throw new Error(`bad rectangle "${value}", want x,y,w,h`);
  return { x, y, width, height };
}

async function cmdCapture(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      url: { type: "string" }, path: { type: "string" }, base: { type: "string" },
      selector: { type: "string" }, out: { type: "string" },
      viewport: { type: "string", default: "1440x900" }, dpr: { type: "string", default: "1" },
      scheme: { type: "string", default: "dark" }, "full-page": { type: "boolean" },
      wait: { type: "string" }, delay: { type: "string" },
      hide: { type: "string", multiple: true }, mask: { type: "string", multiple: true },
    },
  });
  const [width, height] = values.viewport.split("x").map(Number);
  const out = values.out ?? join(DEFAULT_CAPTURES, "capture.png");
  const { image } = await capture(
    {
      url: values.url, path: values.path, selector: values.selector,
      viewport: { width, height }, dpr: Number(values.dpr), scheme: values.scheme,
      fullPage: values["full-page"], waitFor: values.wait ?? values.selector,
      delay: values.delay ? Number(values.delay) : undefined,
      hide: list(values.hide), mask: list(values.mask),
    },
    { baseUrl: values.base ?? "http://localhost:5173" },
  );
  await saveImage(out, image);
  console.log(`captured ${out} (${image.width}×${image.height})`);
}

async function cmdCompare(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      name: { type: "string" }, out: { type: "string" }, threshold: { type: "string" },
      fit: { type: "string" }, "crop-ref": { type: "string" }, "scale-ref": { type: "string" },
      "min-score": { type: "string" }, strict: { type: "boolean" }, "include-aa": { type: "boolean" },
    },
  });
  if (positionals.length !== 2) throw new Error("compare needs <reference> <actual>");
  const [refPath, actualPath] = positionals;
  let reference = await loadImage(refPath);
  if (values["crop-ref"]) reference = crop(reference, parseRect(values["crop-ref"]));
  if (values["scale-ref"]) {
    const s = Number(values["scale-ref"]);
    reference = resize(reference, reference.width * s, reference.height * s);
  }
  const actual = await loadImage(actualPath);
  const name = values.name ?? basename(actualPath, extname(actualPath));
  const reportsDir = values.out ? join(values.out, "..") : DEFAULT_REPORTS;
  const dir = values.out ?? join(DEFAULT_REPORTS, name);
  const result = compareImages(reference, actual, {
    threshold: values.threshold ? Number(values.threshold) : undefined,
    fit: values.fit,
    includeAA: values["include-aa"],
    minScore: values["min-score"] ? Number(values["min-score"]) : undefined,
  });
  const report = await writeComparison(dir, result, { name, reference: refPath, actual: actualPath });
  await updateIndex(reportsDir, [summarize(report)]);
  console.log(formatLine(report));
  for (const r of report.regions.slice(0, 5)) {
    console.log(`      region ${r.x},${r.y} ${r.width}×${r.height}  ${r.pixels}px`);
  }
  console.log(`      ${dir}/  (npm run pixel:view to inspect)`);
  if (values.strict && !report.pass) process.exitCode = 1;
}

async function cmdCheck(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { only: { type: "string" }, accept: { type: "boolean" } },
  });
  const { failed, reports } = await runManifest(positionals[0] ?? DEFAULT_MANIFEST, {
    only: values.only,
    accept: values.accept,
  });
  if (reports.length) {
    console.log(`\n${reports.length - failed.length}/${reports.length} passed. npm run pixel:view to inspect.`);
  }
  if (failed.length) process.exitCode = 1;
}

async function cmdView(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      port: { type: "string", default: "4477" },
      host: { type: "string", default: "127.0.0.1" },
      reports: { type: "string", default: DEFAULT_REPORTS },
    },
  });
  const { url } = await serve({ port: Number(values.port), host: values.host, reportsDir: values.reports });
  console.log(`pixel viewer on ${url}  (reports: ${values.reports})`);
}

const [command, ...rest] = process.argv.slice(2);
const commands = { capture: cmdCapture, compare: cmdCompare, check: cmdCheck, view: cmdView };
try {
  if (!commands[command]) {
    console.log(HELP);
    if (command && command !== "help") process.exitCode = 1;
  } else {
    await commands[command](rest);
  }
} catch (err) {
  console.error(`pixel ${command}: ${err.message}`);
  process.exitCode = 1;
} finally {
  if (command !== "view") await closeBrowser();
}
