# Design canvas

A Figma-like board of every dashboard page, in every state, rendered by the
real app against mocked data. No backend needed.

```sh
cd web
npm install
npm run canvas          # opens http://localhost:5173/canvas.html
```

## Using the board

| Action                      | How                                        |
| --------------------------- | ------------------------------------------ |
| Pan                         | Scroll, or drag anywhere                   |
| Zoom                        | ⌘/Ctrl + scroll, trackpad pinch, `+` / `-` |
| Fit everything / selection  | `⇧1` / `⇧2`, `0` for 100%                  |
| Step through frames         | `←` `→`                                    |
| Use a frame (click, type)   | Double-click or `Enter`; `Esc` to return   |
| Reload frames after an edit | `R` (Vite also hot-reloads them)           |
| Share a frame               | "Copy link" → `canvas.html#frame=<key>`    |

The toolbar switches frames between dark and light theme and opens the
selected frame on its own (`/canvas-frame.html?frame=<key>`), which is the
URL to point screenshot or pixel-diff tools at.

## How it works

Each frame is an iframe that loads `canvas-frame.html`. Before the app
boots, `mock/runtime.ts` replaces `window.fetch` (for `/api/*`) and
`WebSocket` (for `/api/live`) with an in-memory server. The app itself is
unchanged and does not know it is mocked.

- `mock/world.ts`: the base world (signed-in admin, Acme workspace,
  `storefront` project) and core handlers. Time is pinned to `NOW` so
  frames are deterministic.
- `mock/fixtures/*`: realistic default data for project, workspace and
  system pages.
- `frames/*.frames.ts(x)`: the frames. Picked up automatically.

Once the network goes quiet a frame sets `data-canvas-ready` on `<html>`
(and posts `canvas-frame-ready` to the board).

## Adding frames

Create `src/canvas/frames/<anything>.frames.ts`:

```ts
import { defineFlow } from "../define";
import { NEVER, fail } from "../mock/runtime";
import { ids } from "../mock/world";

export default defineFlow({
  feature: "Project", // section on the board
  flow: "Deployments", // row inside the section
  order: 10,
  frames: [
    {
      id: "failed",
      title: "Failed",
      note: "Build broke; previous release keeps serving",
      route: `/project/${ids.project}/deployments`,
      setup: ({ db, server }) => {
        db.releases[0].status = "failed"; // mutate the world…
        server.get("releases/:id", NEVER); // …or override a handler
        server.get("projects/:id/strategy", fail(500, "Boom"));
        server.onLive("canary", { rollout: null, can_manage: true });
      },
    },
  ],
});
```

Frames can also render a single component instead of a page:
`render: () => <Button variant="primary">Deploy</Button>` (use `.tsx`).
Set `width` / `height` for a different viewport (default 1440×900), and
`after(doc)` to click something open once the page has rendered.

Requests no handler answers log `[canvas] unmocked request: …` in the
frame's console and return 404, so a missing fixture is easy to spot.

## Snapshots

With the dev server running:

```sh
npm i -D playwright && npx playwright install chromium   # once
npm run canvas:snapshots -- --out canvas-snapshots --filter deployments --theme light --scale 2
```

Writes one PNG per frame and lists any unmocked requests.
