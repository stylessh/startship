// Minimal RGBA image helpers on top of pngjs. An image is { width, height, data }
// where data is a Uint8Array/Buffer of width * height * 4 bytes.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { PNG } from "pngjs";

export function createImage(width, height, fill = [0, 0, 0, 0]) {
  const data = Buffer.alloc(width * height * 4);
  if (fill.some((v) => v !== 0)) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = fill[0];
      data[i + 1] = fill[1];
      data[i + 2] = fill[2];
      data[i + 3] = fill[3];
    }
  }
  return { width, height, data };
}

export function decodePng(buffer) {
  const png = PNG.sync.read(buffer);
  return { width: png.width, height: png.height, data: png.data };
}

export function encodePng(image) {
  const png = new PNG({ width: image.width, height: image.height });
  Buffer.from(image.data.buffer, image.data.byteOffset, image.data.length).copy(png.data);
  return PNG.sync.write(png);
}

/** Loads a PNG from a file path, an http(s) URL or a Buffer. */
export async function loadImage(source) {
  if (Buffer.isBuffer(source)) return decodePng(source);
  if (/^https?:\/\//.test(source)) {
    const res = await fetch(source);
    if (!res.ok) throw new Error(`GET ${source} failed: ${res.status}`);
    const type = res.headers.get("content-type") ?? "";
    if (type && !type.includes("png")) {
      throw new Error(`${source} is ${type}; only PNG references are supported (convert it first)`);
    }
    return decodePng(Buffer.from(await res.arrayBuffer()));
  }
  return decodePng(await readFile(source));
}

export async function saveImage(path, image) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, encodePng(image));
}

export function crop(image, { x, y, width, height }) {
  x = Math.max(0, Math.round(x));
  y = Math.max(0, Math.round(y));
  width = Math.min(Math.round(width), image.width - x);
  height = Math.min(Math.round(height), image.height - y);
  if (width <= 0 || height <= 0) throw new Error("crop rectangle is outside the image");
  const out = createImage(width, height);
  for (let row = 0; row < height; row++) {
    const start = ((y + row) * image.width + x) * 4;
    out.data.set(image.data.subarray(start, start + width * 4), row * width * 4);
  }
  return out;
}

/** Bilinear resize. Use for aligning a reference captured at another scale. */
export function resize(image, width, height) {
  width = Math.max(1, Math.round(width));
  height = Math.max(1, Math.round(height));
  if (width === image.width && height === image.height) return image;
  const out = createImage(width, height);
  const sx = image.width / width;
  const sy = image.height / height;
  const src = image.data;
  for (let y = 0; y < height; y++) {
    const fy = Math.max(0, (y + 0.5) * sy - 0.5);
    const y0 = Math.min(image.height - 1, Math.floor(fy));
    const y1 = Math.min(image.height - 1, y0 + 1);
    const wy = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.max(0, (x + 0.5) * sx - 0.5);
      const x0 = Math.min(image.width - 1, Math.floor(fx));
      const x1 = Math.min(image.width - 1, x0 + 1);
      const wx = fx - x0;
      const a = (y0 * image.width + x0) * 4;
      const b = (y0 * image.width + x1) * 4;
      const c = (y1 * image.width + x0) * 4;
      const d = (y1 * image.width + x1) * 4;
      const o = (y * width + x) * 4;
      for (let k = 0; k < 4; k++) {
        const top = src[a + k] * (1 - wx) + src[b + k] * wx;
        const bottom = src[c + k] * (1 - wx) + src[d + k] * wx;
        out.data[o + k] = Math.round(top * (1 - wy) + bottom * wy);
      }
    }
  }
  return out;
}

/** Places an image on a larger canvas at (0,0), filling the rest with `fill`. */
export function pad(image, width, height, fill = [255, 0, 255, 255]) {
  if (width === image.width && height === image.height) return image;
  const out = createImage(width, height, fill);
  for (let row = 0; row < image.height; row++) {
    const start = row * image.width * 4;
    out.data.set(image.data.subarray(start, start + image.width * 4), row * width * 4);
  }
  return out;
}

/** Composites an image over a solid background so alpha never skews comparisons. */
export function flatten(image, background = [255, 255, 255]) {
  const out = createImage(image.width, image.height);
  const s = image.data;
  for (let i = 0; i < s.length; i += 4) {
    const a = s[i + 3] / 255;
    out.data[i] = Math.round(s[i] * a + background[0] * (1 - a));
    out.data[i + 1] = Math.round(s[i + 1] * a + background[1] * (1 - a));
    out.data[i + 2] = Math.round(s[i + 2] * a + background[2] * (1 - a));
    out.data[i + 3] = 255;
  }
  return out;
}

/** Draws `src` onto `dst` at (dx, dy). Both opaque; no blending. */
export function blit(dst, src, dx, dy) {
  for (let row = 0; row < src.height; row++) {
    const ty = dy + row;
    if (ty < 0 || ty >= dst.height) continue;
    const start = row * src.width * 4;
    const w = Math.min(src.width, dst.width - dx);
    dst.data.set(src.data.subarray(start, start + w * 4), (ty * dst.width + dx) * 4);
  }
}
