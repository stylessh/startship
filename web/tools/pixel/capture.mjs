// Screenshots a page or a single element with Playwright, with the knobs
// needed for stable, comparable captures: fixed viewport and scale, frozen
// animations, hidden or masked dynamic content, and mocked API routes so the
// dashboard renders without a running daemon.
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { decodePng } from "./image.mjs";

const FREEZE_CSS = `
*, *::before, *::after {
  animation-duration: 0s !important;
  animation-delay: 0s !important;
  transition-duration: 0s !important;
  transition-delay: 0s !important;
  caret-color: transparent !important;
}
html { scroll-behavior: auto !important; }
`;

let sharedBrowser;

export async function getBrowser() {
  if (!sharedBrowser) {
    sharedBrowser = await chromium.launch(
      process.env.PIXEL_CHROMIUM ? { executablePath: process.env.PIXEL_CHROMIUM } : {},
    );
  }
  return sharedBrowser;
}

export async function closeBrowser() {
  await sharedBrowser?.close();
  sharedBrowser = undefined;
}

/** Accepts { width, height } or [width, height]. */
export function normalizeViewport(viewport) {
  if (Array.isArray(viewport)) return { width: viewport[0], height: viewport[1] };
  return { width: 1440, height: 900, ...viewport };
}

function resolveUrl(target, baseUrl, configDir) {
  if (target.page) return pathToFileURL(resolve(configDir, target.page)).toString();
  const url = target.url ?? target.path;
  if (!url) throw new Error("capture needs `url`, `path` or `page`");
  if (/^(https?|file|data):/.test(url)) return url;
  if (!baseUrl) throw new Error(`relative path ${url} needs a baseUrl`);
  return new URL(url, baseUrl).toString();
}

async function installRoutes(context, routes = {}, configDir) {
  for (const [pattern, handler] of Object.entries(routes)) {
    await context.route(pattern, async (route) => {
      if (typeof handler === "string") {
        const file = resolve(configDir, handler);
        const body = await readFile(file);
        const type = extname(file) === ".json" ? "application/json" : "text/plain";
        return route.fulfill({ status: 200, body, contentType: type });
      }
      const { status = 200, json, body = "", headers } = handler;
      return route.fulfill({
        status,
        headers,
        contentType: json !== undefined ? "application/json" : undefined,
        body: json !== undefined ? JSON.stringify(json) : body,
      });
    });
  }
}

async function runActions(page, actions = []) {
  for (const action of actions) {
    if (action.click) await page.click(action.click);
    else if (action.hover) await page.hover(action.hover);
    else if (action.focus) await page.focus(action.focus);
    else if (action.fill) await page.fill(action.fill[0], action.fill[1]);
    else if (action.press) await page.keyboard.press(action.press);
    else if (action.wait) await page.waitForTimeout(action.wait);
    else if (action.waitFor) await page.waitForSelector(action.waitFor);
    else if (action.eval) await page.evaluate(action.eval);
    else throw new Error(`unknown action ${JSON.stringify(action)}`);
  }
}

/**
 * Captures a screenshot and returns { image, buffer }.
 * target: { url | path | page (local HTML file), selector?, viewport?, deviceScaleFactor?, colorScheme?,
 *           waitFor?, delay?, fullPage?, hide?, mask?, actions?, routes?,
 *           storageState?, clip?, freeze? }
 * `dpr` and `scheme` are accepted as short aliases.
 */
export async function capture(target, { baseUrl, configDir = process.cwd() } = {}) {
  const browser = await getBrowser();
  const context = await browser.newContext({
    viewport: normalizeViewport(target.viewport),
    deviceScaleFactor: target.deviceScaleFactor ?? target.dpr ?? 1,
    colorScheme: target.colorScheme ?? target.scheme ?? "dark",
    reducedMotion: "reduce",
    storageState: target.storageState ? resolve(configDir, target.storageState) : undefined,
  });
  try {
    await installRoutes(context, target.routes, configDir);
    const page = await context.newPage();
    await page.goto(resolveUrl(target, baseUrl, configDir), { waitUntil: "networkidle" });
    if (target.freeze !== false) await page.addStyleTag({ content: FREEZE_CSS });
    if (target.hide?.length) {
      await page.addStyleTag({
        content: `${target.hide.join(", ")} { visibility: hidden !important; }`,
      });
    }
    await runActions(page, target.actions);
    if (target.waitFor) await page.waitForSelector(target.waitFor);
    await page.evaluate(() => document.fonts?.ready);
    if (target.delay) await page.waitForTimeout(target.delay);

    const options = {
      animations: "disabled",
      caret: "hide",
      mask: (target.mask ?? []).map((s) => page.locator(s)),
      maskColor: "#ff00ff",
    };
    let buffer;
    if (target.selector) {
      buffer = await page.locator(target.selector).first().screenshot(options);
    } else {
      buffer = await page.screenshot({ ...options, fullPage: !!target.fullPage, clip: target.clip });
    }
    return { buffer, image: decodePng(buffer) };
  } finally {
    await context.close();
  }
}
