# Pixel tools

Capture a page or element, then compare it with a reference image.

```sh
npm run pixel:capture -- --url http://localhost:5173/projects/x --selector ".deploy-header" --out design/pixel-captures/header.png
npm run pixel:compare -- design/references/vercel/header.png design/pixel-captures/header.png
npm run pixel:check            # every entry in design/pixel.manifest.json
```

`compare` writes a report folder (default `design/pixel-reports/<name>/`) with `difference.png` (difference blend), `heatmap.png` (blurred change field over the dimmed reference), `diffmask.png` (pixelmatch), `overlay.png`, `side-by-side.png`, `report.json` (match score and worst 32px regions) and `index.html`, a viewer with swipe, onion, difference, heatmap and mask modes and hot-region boxes.

Set `PIXEL_CHROMIUM` to a Chromium binary if Playwright's bundled browser is not installed (`npx playwright install chromium` installs it).
