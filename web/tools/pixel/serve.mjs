// Tiny static server: the viewer app at / and the reports folder at /reports/.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const VIEWER_DIR = join(dirname(fileURLToPath(import.meta.url)), "viewer");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function safeJoin(root, urlPath) {
  const file = normalize(join(root, decodeURIComponent(urlPath)));
  return file === root || file.startsWith(root + sep) ? file : undefined;
}

export function serve({ port = 4477, host = "127.0.0.1", reportsDir }) {
  const reportsRoot = resolve(reportsDir);
  const server = createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    let file;
    if (pathname.startsWith("/reports/")) file = safeJoin(reportsRoot, pathname.slice("/reports/".length));
    else file = safeJoin(VIEWER_DIR, pathname === "/" ? "index.html" : pathname.slice(1));
    try {
      if (!file || !(await stat(file)).isFile()) throw new Error("not found");
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    }
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, host, () => ok({ server, url: `http://${host}:${server.address().port}/` }));
  });
}
