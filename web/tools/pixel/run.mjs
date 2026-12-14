// Manifest mode: captures/loads both sides of every entry, compares them and
// keeps reports/index.json up to date for the viewer.
//
// Paths in a manifest resolve against the directory you run from (web/ when
// you use the npm scripts).
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import { join, resolve } from "node:path";
import { capture } from "./capture.mjs";
import { compareImages, writeComparison } from "./compare.mjs";
import { crop, loadImage, resize, saveImage } from "./image.mjs";

export const DEFAULT_MANIFEST = "design/pixel.manifest.json";
export const DEFAULT_REPORTS = "design/pixel-reports";
export const DEFAULT_CAPTURES = "design/pixel-captures";

const CAPTURE_KEYS = [
  "url", "path", "page", "selector", "viewport", "dpr", "deviceScaleFactor", "scheme", "colorScheme",
  "waitFor", "wait", "delay", "fullPage", "hide", "mask", "actions", "routes", "storageState",
  "clip", "freeze", "baseUrl",
];

function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
}

/**
 * An entry's `actual` side is either an explicit `actual` spec or the capture
 * keys written directly on the entry (path, selector, …).
 */
export function normalizeEntry(entry) {
  if (!entry.name) throw new Error(`manifest entry without a name: ${JSON.stringify(entry)}`);
  const actual = entry.actual ?? pick(entry, CAPTURE_KEYS);
  if (typeof actual === "object" && actual.wait && !actual.waitFor) actual.waitFor = actual.wait;
  return { ...entry, actual };
}

export async function loadManifest(path = DEFAULT_MANIFEST) {
  const manifest = JSON.parse(await readFile(resolve(path), "utf8"));
  const entries = manifest.entries ?? manifest.targets;
  if (!Array.isArray(entries)) throw new Error(`${path}: "entries" must be an array`);
  return { ...manifest, entries: entries.map(normalizeEntry) };
}

function manifestDefaults(manifest) {
  return {
    viewport: manifest.viewport,
    dpr: manifest.dpr,
    scheme: manifest.scheme,
    hide: manifest.hide,
    mask: manifest.mask,
    routes: manifest.routes,
    storageState: manifest.storageState,
    delay: manifest.delay,
  };
}

function mergeCapture(defaults, spec) {
  const merged = { ...defaults, ...spec };
  for (const key of ["hide", "mask"]) merged[key] = [...(defaults[key] ?? []), ...(spec[key] ?? [])];
  merged.routes = { ...defaults.routes, ...spec.routes };
  return merged;
}

const exists = (p) => access(p).then(() => true, () => false);

/** Turns a side spec (file path, image URL or capture spec) into an image. */
export async function resolveSide(spec, manifest) {
  if (typeof spec === "string") spec = /^https?:/.test(spec) ? { image: spec } : { file: spec };
  let image;
  if (spec.file) image = await loadImage(resolve(spec.file));
  else if (spec.image) image = await loadImage(spec.image);
  else {
    const target = mergeCapture(manifestDefaults(manifest), spec.capture ?? spec);
    const baseUrl = target.baseUrl ?? manifest.baseUrl ?? "http://localhost:5173";
    image = (await capture(target, { baseUrl, configDir: process.cwd() })).image;
  }
  if (spec.crop) image = crop(image, spec.crop);
  if (spec.scale && spec.scale !== 1) {
    image = resize(image, image.width * spec.scale, image.height * spec.scale);
  }
  return image;
}

function referenceFile(entry) {
  const ref = entry.reference;
  if (!ref) return undefined;
  if (typeof ref === "string") return /^https?:/.test(ref) ? undefined : ref;
  return ref.file;
}

export async function updateIndex(reportsDir, summaries) {
  const indexPath = join(reportsDir, "index.json");
  let index = { runs: [] };
  try {
    index = JSON.parse(await readFile(indexPath, "utf8"));
  } catch {}
  for (const s of summaries) {
    index.runs = index.runs.filter((r) => r.name !== s.name);
    index.runs.push(s);
  }
  index.runs.sort((a, b) => b.mismatchPercent - a.mismatchPercent);
  index.updatedAt = new Date().toISOString();
  await mkdir(reportsDir, { recursive: true });
  await writeFile(indexPath, JSON.stringify(index, null, 2) + "\n");
  return index;
}

export function summarize(report) {
  const keys = [
    "name", "group", "description", "matchScore", "mismatchPercent", "mismatchedPixels", "pass",
    "minScore", "sizeMismatch", "width", "height", "createdAt",
  ];
  return pick(report, keys);
}

/**
 * Runs every entry (or the ones whose name contains `only`).
 * accept: write the actual capture over the entry's reference file instead of
 *         comparing (for regression baselines, not for design references).
 */
export async function runManifest(path = DEFAULT_MANIFEST, options = {}) {
  const { only, accept = false, reportsDir = DEFAULT_REPORTS, capturesDir = DEFAULT_CAPTURES } = options;
  const log = options.log ?? console.log;
  const manifest = await loadManifest(path);
  const entries = manifest.entries.filter((e) => !only || e.name.includes(only));
  if (!entries.length) throw new Error(only ? `no entries match "${only}"` : `${path} has no entries`);

  const reports = [];
  const missing = [];
  for (const entry of entries) {
    const started = Date.now();
    const actual = await resolveSide(entry.actual, manifest);
    await saveImage(join(capturesDir, `${entry.name}.png`), actual);

    const refFile = referenceFile(entry);
    if (accept) {
      if (!refFile) throw new Error(`${entry.name}: --accept needs a file reference`);
      await saveImage(resolve(refFile), actual);
      log(`accepted ${entry.name} → ${refFile}`);
      continue;
    }
    if (!entry.reference || (refFile && !(await exists(resolve(refFile))))) {
      log(`skip  ${entry.name}: captured ${join(capturesDir, entry.name + ".png")}, no reference yet`);
      missing.push(entry.name);
      continue;
    }

    const reference = await resolveSide(entry.reference, manifest);
    const result = compareImages(reference, actual, {
      threshold: entry.threshold ?? manifest.threshold,
      includeAA: entry.includeAA ?? manifest.includeAA,
      fit: entry.fit ?? manifest.fit,
      maxMismatch: entry.maxMismatch ?? manifest.maxMismatch,
      minScore: entry.minScore ?? manifest.minScore,
    });
    const report = await writeComparison(join(reportsDir, entry.name), result, {
      name: entry.name,
      group: entry.group,
      description: entry.description,
    });
    reports.push(report);
    log(formatLine(report, Date.now() - started));
  }
  if (reports.length) await updateIndex(reportsDir, reports.map(summarize));
  return { reports, missing, failed: reports.filter((r) => !r.pass) };
}

export function formatLine(report, ms) {
  const mark = report.pass ? "pass" : "FAIL";
  const size = `${report.width}×${report.height}${report.sizeMismatch ? " (sizes differ)" : ""}`;
  const time = ms == null ? "" : `  ${ms}ms`;
  return `${mark}  ${report.name.padEnd(28)} score ${report.matchScore.toFixed(2).padStart(6)}  ${size}${time}`;
}
