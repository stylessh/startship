/**
 * Entry for a single canvas frame (`/canvas-frame.html?frame=<key>`).
 * Builds the frame's world, installs network mocks, then boots the real app.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { frames } from "./registry";
import { createWorld } from "./mock/world";
import { installMocks } from "./mock/runtime";

const params = new URLSearchParams(location.search);
const key = params.get("frame");
const frame = frames.find((f) => f.key === key);
const root = createRoot(document.getElementById("root")!);

const theme = params.get("theme");
if (theme === "light" || theme === "dark") {
  // Mirrors index.html's pre-paint theme script without touching storage.
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.themePreference = theme;
}
document.documentElement.dataset.themeStyle ||= "tinted";
document.documentElement.dataset.accent ||= "green";

async function boot() {
  if (!frame) {
    root.render(<p style={{ padding: 24 }}>Unknown frame “{key}”.</p>);
    return;
  }
  const world = createWorld();
  frame.setup?.(world);
  installMocks(world.server);
  Object.assign(window, { __canvas: { frame: frame.key, world } });
  if (frame.route && !location.hash) location.hash = frame.route;

  // In order: later sheets settle earlier ones, like the static imports in main.tsx.
  await import("../ds/styles/index.css");
  await import("../../style.css");
  await import("../../traffic.css");
  await import("../../access.css");
  await import("../styles.css");
  await import("../uptime.css");
  await import("../foundation.css");
  await import("../ds/styles/app.css");
  if (frame.render) {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    const { UIProvider } = await import("../providers/UIProvider");
    root.render(
      <StrictMode>
        <QueryClientProvider client={client}>
          <UIProvider>{frame.render()}</UIProvider>
        </QueryClientProvider>
      </StrictMode>,
    );
  } else {
    const { App } = await import("../App");
    root.render(
      <StrictMode>
        <App pathname="/" />
      </StrictMode>,
    );
  }
  if (frame.after) {
    await new Promise((done) => setTimeout(done, 600));
    await frame.after(document);
  }
}
void boot();
