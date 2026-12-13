import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const FREEZE_CSS = `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}`;

let browserPromise;
function browser() {
  const executablePath = process.env.PIXEL_CHROMIUM || undefined;
  browserPromise ??= chromium.launch(executablePath ? { executablePath } : {});
  return browserPromise;
}

export async function closeBrowser() {
  if (browserPromise) await (await browserPromise).close();
  browserPromise = undefined;
}

export async function capture(opts) {
  const b = await browser();
  const context = await b.newContext({
    viewport: { width: opts.width ?? 1440, height: opts.height ?? 900 },
    deviceScaleFactor: opts.dpr ?? 1,
    colorScheme: opts.scheme ?? "dark",
    reducedMotion: "reduce",
    storageState: opts.storage && fs.existsSync(opts.storage) ? opts.storage : undefined,
  });
  const page = await context.newPage();
  try {
    await page.goto(opts.url, { waitUntil: "networkidle" });
    if (opts.wait) await page.waitForSelector(opts.wait, { state: "visible" });
    await page.addStyleTag({ content: FREEZE_CSS });
    if (opts.hide?.length) await page.addStyleTag({ content: `${opts.hide.join(",")}{visibility:hidden!important}` });
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    if (opts.selector) {
      await page.locator(opts.selector).first().screenshot({ path: opts.out, animations: "disabled" });
    } else {
      await page.screenshot({ path: opts.out, fullPage: !!opts.full, animations: "disabled" });
    }
  } finally {
    await context.close();
  }
}
