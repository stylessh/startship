#!/usr/bin/env node
// Captures a page or one element as a PNG with animations frozen, so repeated
// captures are stable enough to diff.
//
// Usage: node tools/pixel/capture.mjs --url http://localhost:5173/... --out shot.png
//        [--selector ".deploy-card"] [--width 1440] [--height 900] [--dpr 1]
//        [--wait "selector"] [--hide ".toast,.clock"] [--scheme dark|light]
//        [--full] [--storage auth.json]
import { parseArgs } from "node:util";
import { capture, closeBrowser } from "./lib.mjs";

const { values } = parseArgs({
  options: {
    url: { type: "string" },
    out: { type: "string" },
    selector: { type: "string" },
    width: { type: "string", default: "1440" },
    height: { type: "string", default: "900" },
    dpr: { type: "string", default: "1" },
    wait: { type: "string" },
    hide: { type: "string" },
    scheme: { type: "string", default: "dark" },
    full: { type: "boolean", default: false },
    storage: { type: "string" },
  },
});

if (!values.url || !values.out) {
  console.error("usage: capture.mjs --url <url> --out <file.png> [--selector css]");
  process.exit(2);
}

await capture({
  url: values.url,
  out: values.out,
  selector: values.selector,
  width: Number(values.width),
  height: Number(values.height),
  dpr: Number(values.dpr),
  wait: values.wait,
  hide: values.hide?.split(",").map((s) => s.trim()).filter(Boolean),
  scheme: values.scheme,
  full: values.full,
  storage: values.storage,
});
await closeBrowser();
console.log(`saved ${values.out}`);
