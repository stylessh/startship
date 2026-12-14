# Startship dashboard redesign

The single source of truth for the dashboard redesign. Every redesign thread
starts from the `claude/project-thread-bvgib1` branch and this file. If you
change a rule here, change the code with it (and the other way round).

Status: PRs #1–#6 and the follow-up layout work from #7 live together on this
branch, and every real page renders with the design system's tokens and shell
(see [Integration](#integration-what-this-branch-did)).

## Ground rules

1. **`web/src/ds` is the design system.** Tokens, components and shell come
   from there. When anything else disagrees with it on styles or layout,
   `ds` wins.
2. **No raw colors in screens.** Use the semantic tokens (`--bg-*`, `--fg-*`,
   `--border-*`, `--shadow-*`, status and accent tokens). Ramp steps
   (`--gray-9`) only for status/category color. Charts use `--chart-*`.
3. **One icon component.** `components/Icon.tsx` (Hugeicons) is the only way
   to draw an icon.
4. **Every page state lives on the canvas.** A new page or state gets a frame
   in `web/src/canvas/frames`. Review layouts there, not in prose.
5. **Check visually, not just with `tsc`.** Regenerate the canvas snapshots
   (or `npm run pixel:check`) before calling UI work done.

## Map

| What                                                 | Where                                                                                                                      |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Design system (tokens, components, shell)            | `web/src/ds/` (see `web/src/ds/README.md`)                                                                                 |
| Palette generator (OKLCH ramps)                      | `web/scripts/generate-palette.mjs` → `ds/styles/palette.css` (never edit by hand)                                          |
| Semantic tokens                                      | `web/src/ds/styles/tokens.css`                                                                                             |
| ds components CSS / shell CSS                        | `web/src/ds/styles/components.css`, `web/src/ds/styles/shell.css`                                                          |
| **App layer** (legacy → ds bridge + dashboard shell) | `web/src/ds/styles/app.css`                                                                                                |
| Legacy stylesheets (being retired)                   | `web/style.css`, `web/traffic.css`, `web/access.css`, `web/src/styles.css`, `web/src/uptime.css`, `web/src/foundation.css` |
| Dashboard shell                                      | `web/src/layouts/DashboardLayout.tsx`                                                                                      |
| Icons                                                | `web/src/components/Icon.tsx`                                                                                              |
| Chart kit                                            | `web/src/components/charts/` (gallery: `/charts.html`)                                                                     |
| Deployments page (first page fully on ds)            | `web/src/views/project/DeploymentsView.tsx`, `web/src/views/project/deployments/`                                          |
| ds preview (no backend)                              | `/design`, `/design/components`, `/design/tokens` (`web/src/views/design/`)                                                |
| Design canvas                                        | `web/canvas.html`, `web/src/canvas/` (see `web/src/canvas/README.md`)                                                      |
| Pixel diff toolkit                                   | `web/tools/pixel/` (see `web/tools/pixel/README.md`), manifest `web/design/pixel.manifest.json`                            |
| Pixel baselines / design references                  | `web/design/references/<source>/`                                                                                          |

## Design system

Built on [Base UI](https://base-ui.com) with plain CSS. Every primitive's
size, radius, color, state and motion matches a measured reference sheet
(computed styles, light and dark). The code is ours; only the numbers were
matched. `/design/primitives` renders each primitive with a `data-parity` key
so the values can be re-measured at any time (see "Primitive parity" below).

**Tokens** (`tokens.css`)

- Color: 12-step OKLCH ramps for gray, green, lime (brand), blue, amber, red,
  violet, pink, orange, cyan. Steps 1–2 backgrounds, 3–5 component states,
  6–8 borders, 9–10 solid fills, 11 secondary text, 12 primary text. Alpha
  steps (`--gray-a3`) work on any surface.
  Gray is fully neutral (chroma 0). The ramps' lightness, chroma and alpha
  curves live in `generate-palette.mjs`; regenerate, never hand-edit.
- Surfaces: `--bg-app` (window + sidebar) → `--bg-surface` (content panel)
  → `--bg-card` (cards) → `--bg-overlay` (menus, dialogs). Component fills
  `--bg-component` (gray-3). States: `--bg-hover` (gray-a3), `--bg-active`
  (gray-a4), `--bg-selected`.
- Text: `--fg-1` gray-12, `--fg-2` gray-11, `--fg-3` gray-10, disabled gray-9.
- Borders: `--border-1|2|3` (gray-3/6/7). Focus is a 1px gray-9 outline at
  -1px offset, not a glow.
- Elevation: `--shadow-base|small|medium|large` (aliased as
  `--shadow-border|sm|md|lg`), softened from the reference (5% ring, 3.5%
  drop layers in light; 6% in dark). Secondary buttons, inputs and cards sit on
  `--shadow-small`; menus and tooltips on medium; dialogs on large.
- Type: Inter Variable (UI), Geist Mono (IDs, commits, logs). 13px default
  (`--text-sm`), 12px meta (`--text-xs`), 14px card titles (`--text-md`),
  20px page titles (`--text-xl`).
- Controls 24/28/32/40px (`--control-xs…lg`), horizontal padding 8/10/12/16.
  Buttons are pills by default (`shape="rounded"` gives 8px). Radius scale
  2/4/6/8/10/12/14/16px; 4px spacing grid. Press scales to 0.98, easing
  `cubic-bezier(0.22, 1, 0.36, 1)`.
- Mono stays Geist Mono (the reference uses a licensed font we don't ship).
- Theme: `:root[data-theme="light"|"dark"]` (managed by `lib/theme.ts`).
  Accent: `:root[data-accent]` → `--accent-solid`, `--accent-fg`,
  `--accent-subtle`. The "Tinted" appearance setting adds a faint accent wash
  in `app.css`; "Carbon" is the pure token palette.

**Components** (`import { … } from "../ds"`): Button (primary, secondary,
tertiary, ghost, danger, accent, link; xs–lg; pill or rounded; icon-only;
loading), ButtonGroup,
Status/StatusDot, Badge, Kbd, Avatar, Input, SearchInput, Field, Select,
Switch, Checkbox, SegmentedControl, Tabs, Menu, Popover, Tooltip, Dialog,
Card, Widget, Metric, Sparkline, Meter, Callout, EmptyState, Shot, Sections,
Properties, List, Timeline, LogView. Variants are data attributes
(`data-variant`, `data-size`, `data-tone`); every class is `ds-*`.

**Shell** (Vercel-like): a 240px sidebar on `--bg-app` (gray-2 in light)
plus one inset content panel on `--bg-surface` (8px margin, 12px radius,
`--shadow-panel`). The panel opens with a 44px topbar holding the breadcrumb
(workspace / project / section) and the mobile menu button. Pages render a
20px title + summary + actions header, with content in a 1200px frame (720px
for forms/settings). Only the primitives follow the measured reference; the
layout is ours.
`AppShell`, `Sidebar.*`, `Topbar`, `Breadcrumb`, `Toolbar`, `Split`,
`SideSection`, `Page`, `PageHeader` are the ds building blocks.

### How legacy screens get the design system

Most screens still use legacy class names. `ds/styles/app.css` is loaded last
(by `main.tsx` and the canvas frame) and:

1. Aliases every legacy variable to a ds token (`--bg` → `--bg-surface`,
   `--panel` → `--bg-raised`, `--line` → `--gray-a4`, `--text` → `--fg-1`,
   `--muted` → `--fg-2`, `--accent` → `--accent-solid`, `--success` →
   `--green-11`, foundation's `--fs-*`/`--ring`/`--radius-*` → ds scale…).
2. Sets body type to the ds fonts and scale.
3. Restyles the dashboard shell markup with the exact metrics of
   `ds/styles/shell.css`.

So a legacy page already paints with ds tokens. **Migrating a page** means
replacing its legacy markup with ds components (as `DeploymentsView` does),
then deleting the legacy rules it no longer uses. Don't add new rules to the
legacy sheets; put page CSS next to the page and use ds tokens.

## Icons

- Hugeicons free stroke set via `@hugeicons/react` +
  `@hugeicons/core-free-icons`, wrapped by `Icon` (`name`, `size`,
  `strokeWidth`, `className`). One stroke weight: 1.5. Size comes from CSS
  (`--icon-xs|sm|md|lg` = 12/14/16/18).
- Pick the simplest glyph (fewest strokes) that still reads, e.g. `Tick02`,
  `Pulse01`, `Undo02`, `Refresh`, `Internet`.
- Add a glyph by mapping a new key in `Icon.tsx`; keep existing keys stable
  (API and recipe icons resolve by name). Never import an icon library
  directly in a view.
- Every icon renders `data-icon="<name>"`, which tests should use.

## Charts

`web/src/components/charts`: `TimeSeriesChart` (line/area, crosshair +
tooltip, deploy markers, dashed partial tail, reference lines), `BarChart`
(stacked, 2px gaps, per-bar color, selectable), `Sparkline`, `Delta`,
`MetricTabs`, `StatWidget`, `StatusTracker`, `Meter`. Dependency-free SVG,
keyboard reachable, each with a screen-reader table.

Colors only from `--chart-*` in `charts.css`. Single series use
`--chart-primary` (accent); multi-series use the validated 5-slot categorical
palette `--chart-1…5` (blue, pink, orange, aqua, violet) in that order. Keep
it: it passes lightness, chroma, CVD and 3:1 checks in both themes.

Preview: `npm run dev` → `/charts.html`.

## Design canvas

```sh
cd web && npm install && npm run canvas    # http://localhost:5173/canvas.html
```

99 frames of the real app against mocked data (no backend), grouped by
feature and flow: Project (deployment states, all project pages, detail
states), Workspace (pages, details, empty workspace), Account & system.
Pan/zoom like Figma; double-click a frame to use it; dark/light toggle;
`canvas.html#frame=<key>` deep links; `/canvas-frame.html?frame=<key>` opens a
single frame for screenshots.

Add a frame: `web/src/canvas/frames/<x>.frames.ts` exporting
`defineFlow({ feature, flow, frames: [{ id, title, route, setup }] })`. The
mock world lives in `src/canvas/mock/`. Unmocked API calls log
`[canvas] unmocked request`.

Snapshots of every frame (run `npm run dev` first):

```sh
npm run canvas:snapshots -- --out /tmp/canvas [--theme light] [--filter deployments]
```

## Primitive parity

`/design/primitives` (in the dev server) shows every primitive in a fixed
order with `data-parity="button-primary"` style keys. To re-check: read each
element's computed styles with Playwright in both themes and compare them to
the reference sheet. Last run: 23/25 identical in light and 24/25 in dark.
The remaining differences are invisible: a transparent shadow layer on the
light switch, and a 10/255 red-channel difference on the 11% blue badge tint.
Since then the shadows were softened on purpose, so shadow values will now
differ from the reference; everything else still matches.

## Pixel diff toolkit

```sh
npm run pixel:compare -- <reference.png> <actual.png>   # overlay, difference blend, heatmap, score
npm run pixel:check                                     # every entry in design/pixel.manifest.json
npm run pixel:check -- --accept                          # rewrite regression baselines (never design references)
npm run pixel:view                                      # viewer at http://127.0.0.1:4477
npm run pixel:test                                      # engine unit tests
```

The manifest holds 12 regression baselines for the deployments page
(`design/references/startship/`). They were re-accepted after the primitive
parity work; `pixel:check` passes 12/12.

**Chromium.** The pixel tools and `canvas:snapshots` use Playwright. Either
run `npx playwright install chromium` once, or point both at an existing
browser with `PIXEL_CHROMIUM`, e.g. on macOS:

```sh
export PIXEL_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

Still open: which of the two Alan wants as the default on the Mac.

## Local setup (Alan's Mac)

- Checkout: `~/Dev/startship`, on this branch.
- Daemon + dashboard: `~/Dev/startship/.dev/start.sh`, then open the
  dashboard (Vite on :5173 proxies the API to the daemon on :9000; see
  `docs/development.md`).
- Admin password: `~/Dev/startship/.dev/admin-password.txt`. `.dev/` is
  gitignored; never commit it.
- No backend needed for design work: `npm run canvas` or `/design`.

## Conventions

- Branch per thread, PR into this integration branch (or `main` once it
  lands). Keep PRs scoped to one feature and update this file when a rule,
  token or location changes.
- Before handing off UI work: `npm run typecheck`, `npm test`,
  `npm run format:check`, `npm run build`, then canvas snapshots (or
  `pixel:check`) and look at the changed frames.
- Use ds components for anything new; don't reintroduce a parallel set of
  primitives (`foundation.css` was one; its values now come from ds tokens).
- Sentence case for UI copy. Relative times, mono for IDs/commits.

## Integration: what this branch did

All six PRs were already merged into the combined branch (#7) in git, but the
real pages never loaded the design system: `main.tsx` imported only the
legacy sheets plus a new `foundation.css`, so the ds tokens and shell only
showed on `/design` and the deployments page. This branch:

- Loads `ds/styles/index.css` globally and adds `ds/styles/app.css` last
  (token bridge, type, shell), in the app and in canvas frames.
- Moves the dashboard onto the ds shell metrics and adds the ds `Topbar` +
  `Breadcrumb` to the content panel (`Breadcrumb` gained a `link` prop for
  router links).
- Points chart mono text at `--font-mono`.
- Lets `canvas:snapshots` use `PIXEL_CHROMIUM`, like the pixel tools.
- Re-accepts the 12 deployments pixel baselines.

Before/after snapshots of all 99 frames were compared during the merge.

## Next up

- Swap Traffic, Requests and Uptime to the chart kit (they still draw the
  legacy charts).
- Migrate pages from legacy markup to ds components, one flow at a time,
  deleting legacy CSS as it goes (Overview and Workspace → Projects first).
- Fix the app issues the canvas surfaced (see PR #5): duplicate React keys in
  `DeploymentsView` and `SourceView`, wrong `/system/updates` heading, the
  "Policies system" activity label, dot-per-sample history charts.
