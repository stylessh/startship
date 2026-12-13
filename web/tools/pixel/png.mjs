// Small PNG helpers shared by the pixel tools.
import fs from "node:fs";
import { PNG } from "pngjs";

export function readPng(file) {
  return PNG.sync.read(fs.readFileSync(file));
}

export function writePng(file, png) {
  fs.writeFileSync(file, PNG.sync.write(png));
}

export function blank(width, height, rgba = [0, 0, 0, 0]) {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = rgba[0];
    png.data[i + 1] = rgba[1];
    png.data[i + 2] = rgba[2];
    png.data[i + 3] = rgba[3];
  }
  return png;
}

// Places `src` on a canvas of width x height at the top left, filling the rest
// with transparent pixels, so two captures of different sizes can be compared.
export function padTo(src, width, height) {
  if (src.width === width && src.height === height) return src;
  const out = blank(width, height);
  PNG.bitblt(src, out, 0, 0, Math.min(src.width, width), Math.min(src.height, height), 0, 0);
  return out;
}

// Composites a pixel over a solid background so transparent padding compares
// as the background color instead of as black.
export function flatten(png, bg = [255, 255, 255]) {
  const out = new PNG({ width: png.width, height: png.height });
  for (let i = 0; i < png.data.length; i += 4) {
    const a = png.data[i + 3] / 255;
    out.data[i] = Math.round(png.data[i] * a + bg[0] * (1 - a));
    out.data[i + 1] = Math.round(png.data[i + 1] * a + bg[1] * (1 - a));
    out.data[i + 2] = Math.round(png.data[i + 2] * a + bg[2] * (1 - a));
    out.data[i + 3] = 255;
  }
  return out;
}
