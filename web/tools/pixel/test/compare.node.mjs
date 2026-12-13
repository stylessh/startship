import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { align, compareImages, findRegions, writeComparison } from "../compare.mjs";
import { createImage, crop, decodePng, encodePng, resize } from "../image.mjs";
import { normalizeEntry } from "../run.mjs";

function card(width, height, { offset = 0, color = [17, 17, 17, 255] } = {}) {
  const img = createImage(width, height, [10, 10, 10, 255]);
  for (let y = 10 + offset; y < 30 + offset; y++) {
    for (let x = 10; x < 50; x++) img.data.set(color, (y * width + x) * 4);
  }
  return img;
}

test("identical images score 100 with no regions", () => {
  const { report } = compareImages(card(64, 40), card(64, 40));
  assert.equal(report.mismatchedPixels, 0);
  assert.equal(report.matchScore, 100);
  assert.equal(report.pass, true);
  assert.deepEqual(report.regions, []);
});

test("a 1px shift is caught and localised", () => {
  const a = card(64, 40, { color: [240, 240, 240, 255] });
  const b = card(64, 40, { color: [240, 240, 240, 255], offset: 1 });
  const { report } = compareImages(a, b, { minScore: 99.9 });
  assert.equal(report.mismatchedPixels, 80); // top and bottom edges of a 40px wide box
  assert.equal(report.pass, false);
  const [r] = report.regions;
  assert.ok(r.x <= 10 && r.y <= 10 && r.x + r.width >= 50 && r.y + r.height >= 31);
});

test("threshold controls colour tolerance", () => {
  const a = card(64, 40, { color: [200, 200, 200, 255] });
  const b = card(64, 40, { color: [203, 200, 200, 255] });
  assert.equal(compareImages(a, b).report.mismatchedPixels, 0);
  assert.equal(compareImages(a, b, { threshold: 0 }).report.mismatchedPixels, 800);
});

test("different sizes are padded, and fit=width rescales the reference", () => {
  const padded = compareImages(card(64, 40), card(64, 36));
  assert.equal(padded.report.sizeMismatch, true);
  assert.equal(padded.report.height, 40);
  assert.ok(padded.report.mismatchedPixels >= 64 * 4);
  const big = resize(card(64, 40), 128, 80);
  const fitted = align(big, card(64, 40), "width");
  assert.equal(fitted.width, 64);
  assert.equal(fitted.height, 40);
});

test("crop and png round-trip", () => {
  const img = crop(card(64, 40), { x: 10, y: 10, width: 40, height: 20 });
  assert.equal(img.width, 40);
  const back = decodePng(encodePng(img));
  assert.deepEqual([...back.data.subarray(0, 4)], [17, 17, 17, 255]);
});

test("findRegions merges nearby pixels and splits distant ones", () => {
  const mask = new Uint8Array(200 * 100);
  mask[10 * 200 + 10] = mask[12 * 200 + 14] = 1;
  mask[90 * 200 + 190] = 1;
  assert.equal(findRegions(mask, 200, 100).length, 2);
});

test("writeComparison writes every artifact", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pixel-"));
  const report = await writeComparison(dir, compareImages(card(64, 40), card(64, 40, { offset: 2 })), { name: "t" });
  for (const f of ["reference", "actual", "diff", "difference", "heatmap", "overlay", "side-by-side"]) {
    assert.ok((await readFile(join(dir, `${f}.png`))).length > 0, f);
  }
  assert.equal(JSON.parse(await readFile(join(dir, "report.json"), "utf8")).name, report.name);
});

test("manifest entries accept capture keys inline", () => {
  const e = normalizeEntry({ name: "x", path: "/a", selector: ".b", wait: ".c", reference: "r.png", minScore: 97 });
  assert.deepEqual(e.actual, { path: "/a", selector: ".b", wait: ".c", waitFor: ".c" });
});
