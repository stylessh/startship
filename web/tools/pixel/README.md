# pixel: pixel-perfect porting tools

Capture a page or component, compare it with a reference image, and inspect
the gap in a viewer. Built for porting designs (Vercel, Linear, Warp, diffkit)
into the dashboard, and for catching regressions once a screen matches.

Run everything from `web/`. Captures go to `design/pixel-captures/`, reports to
`design/pixel-reports/` (both gitignored). References you want to keep go in
`design/references/<source>/` and are committed.

```sh
npx playwright install chromium            # once per machine

npm run pixel:compare -- design/references/vercel/deploy-header.png design/pixel-captures/deploy-header.png
npm run pixel:check                        # every entry in design/pixel.manifest.json
npm run pixel:view                         # http://127.0.0.1:4477
npm run pixel -- help                      # all options
```

Try it without the app: `npm run pixel:check -- tools/pixel/example/manifest.json`
compares two local HTML cards with deliberate 1px drift, then `npm run pixel:view`.

## Commands

| Command | What it does |
| --- | --- |
| `pixel:capture` | Screenshot a URL, app path or local HTML page, whole viewport or one element (`--selector`). Animations frozen, fonts awaited. `--hide`/`--mask` blank out clocks, avatars and other moving parts. |
| `pixel:compare <ref> <actual>` | Compare two PNGs (paths or URLs). `--crop-ref x,y,w,h` and `--scale-ref 0.5` line up a reference cut from a bigger screenshot or captured at 2x. `--fit width\|stretch\|crop` aligns different sizes. `--strict --min-score 98` exits 1 on a miss. |
| `pixel:check [manifest]` | Captures and compares every manifest entry; exits 1 if any fails its pass rule. `--only name`. `--accept` writes captures over file references (regression baselines only, never design references). |
| `pixel:view` | Viewer for every report. Reloads by itself when a report changes, so keep it open while you iterate. |
| `pixel:test` | Unit tests for the comparison engine. |

## Manifest

`design/pixel.manifest.json`. Root keys are defaults for every entry.

```jsonc
{
  "baseUrl": "http://localhost:5173",
  "viewport": [1440, 900],      // or { "width": 1440, "height": 900 }
  "dpr": 2,                      // capture at 2x when the reference is a retina shot
  "scheme": "dark",
  "minScore": 98,                // pass rule: 100 - mismatch% (or "maxMismatch": 0.5)
  "threshold": 0.1,              // per-pixel colour tolerance; 0 = exact
  "hide": ["[data-relative-time]"],
  "routes": { "**/api/session": "design/fixtures/session.json" },
  "entries": [
    {
      "name": "deploy-header",
      "group": "Deployments",                       // sidebar grouping in the viewer
      "path": "/canvas/deployment/ready",           // the actual side: our app
      "selector": "[data-canvas-frame]",
      "reference": "design/references/vercel/deploy-header.png"
    },
    {
      "name": "deploy-header-vs-live",
      "path": "/canvas/deployment/ready",
      "reference": {                                // a reference can be captured too
        "url": "https://vercel.com/…", "selector": "header",
        "crop": { "x": 0, "y": 0, "width": 1200, "height": 64 }
      },
      "fit": "width"
    }
  ]
}
```

A side (`reference`, or `actual` when not written inline) is one of:

- a PNG path or URL: `"design/references/linear/issue-row.png"`
- `{ "file": "…", "crop": {…}, "scale": 0.5 }`
- a capture spec: `url` / `path` (joined to `baseUrl`) / `page` (local HTML file), plus
  `selector`, `viewport`, `dpr`, `scheme`, `waitFor`, `delay`, `fullPage`, `hide`, `mask`,
  `routes`, `storageState`, `clip` and `actions`
  (`[{ "click": "…" }, { "hover": "…" }, { "fill": ["input", "text"] }, { "press": "Escape" }, { "wait": 200 }]`)
  for hover, open and focus states.

`routes` maps a URL glob to a JSON file or `{ "status": 500, "json": {…} }`, so
screens render, including empty and error states, without a running daemon.

## Reading a report

Each `design/pixel-reports/<name>/` holds:

| File | Use |
| --- | --- |
| `report.json` | `matchScore`, `mismatchedPixels`, `meanChannelDelta`, sizes, `pass`, and `regions`: mismatch bounding boxes, largest first. Agents should read this before looking at images. |
| `side-by-side.png` | reference, actual, mask in one strip |
| `difference.png` | `mix-blend-mode: difference`. Black is identical; any glow is drift. |
| `heatmap.png` | where mismatches cluster, over a dimmed capture (blue, then yellow, then red) |
| `diff.png` | pixelmatch mask: red is a real mismatch, yellow is anti-aliasing only |
| `overlay.png` | 50% blend; doubled edges show offsets |
| `reference.png`, `actual.png` | both inputs after alignment |

Magenta means padding: the two images had different sizes. Fix the size
first, because every row below an extra pixel of height will be off.

## Viewer

Seven modes: side by side, swipe, onion skin (opacity slider), difference
(gain up to ×32 so a 1/255 colour drift shows up), blink, heatmap and mask.
Zoom to 800% with crisp pixels, hover for a loupe with both pixels' hex
values and their delta, and click a region to jump to it.

Keys: `1`–`7` mode, `j`/`k` next/previous report, `+`/`-` zoom, `0` fit,
`r` regions, hold `space` to see the reference.

## Tips for a pixel-perfect port

- Match capture conditions to the reference: viewport, `dpr` (Mobbin and
  most marketing shots are 2x or 3x) and colour scheme. A wrong dpr looks like
  everything is off.
- Compare components, not pages: crop the reference to the element and
  capture with `--selector`. Small targets give clear scores.
- Fix in order: size, then layout (regions along whole edges), then spacing,
  then colour (difference mode with high gain), then type rendering.
- Fonts differ across machines; for sub-percent work compare captures
  taken on the same OS.
- If Playwright's Chromium is missing, set `PIXEL_CHROMIUM` to any Chromium
  or Chrome binary.
