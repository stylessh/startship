import { defineFlow } from "../define";
import { delayed } from "../mock/runtime";
import { NOW, ids, type World } from "../mock/world";

const at = (section: string) => `/project/${ids.project}/${section}`;

/**
 * Hold the frame's "ready" flag back until `after` has run, so screenshots
 * capture the state reached by clicking (tabs, drawers) and not the page
 * underneath it. `system/update` is a background sidebar query.
 */
const holdReady = (world: World) =>
  world.server.get(
    "system/update",
    delayed(1800, { current: "0.24.0", latest: "0.24.0", available: false }),
  );

/** Click the first element matching `selector` once it appears. */
async function click(doc: Document, selector: string, text?: string) {
  for (let i = 0; i < 40; i++) {
    const match = [...doc.querySelectorAll<HTMLElement>(selector)].find(
      (el) => !text || el.textContent?.trim().startsWith(text),
    );
    if (match) {
      match.click();
      return;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
}

const pages = defineFlow({
  feature: "Project",
  flow: "Pages",
  order: 20,
  frames: [
    { id: "overview", title: "Overview", route: at("overview") },
    {
      id: "settings",
      title: "Project settings",
      route: at("overview/settings"),
    },
    { id: "logs", title: "Logs", route: at("logs") },
    { id: "containers", title: "Containers", route: at("containers") },
    { id: "connections", title: "Connections", route: at("connections") },
    { id: "volumes", title: "Volumes", route: at("volumes") },
    { id: "domains", title: "Domains", route: at("domains") },
    { id: "source", title: "Source", route: at("source") },
    { id: "environment", title: "Environment", route: at("environment") },
    { id: "pipeline", title: "Pipeline", route: at("pipeline") },
    { id: "traffic", title: "Traffic", route: at("traffic") },
    { id: "requests", title: "Requests", route: at("requests") },
    { id: "uptime", title: "Uptime", route: at("uptime") },
    { id: "cron", title: "Scheduled jobs", route: at("cron") },
    { id: "activity", title: "Activity", route: at("activity") },
  ],
});

const states = defineFlow({
  feature: "Project",
  flow: "Page states",
  order: 21,
  frames: [
    {
      id: "logs-retained",
      title: "Logs · retained",
      note: "Retained log entries across deployments",
      route: at("logs"),
      setup: holdReady,
      after: (doc) => click(doc, ".traffic-window button", "Retained logs"),
    },
    {
      id: "logs-worker",
      title: "Logs · worker",
      note: "Runtime tail of the background worker",
      route: at("logs/ctr_worker"),
    },
    {
      id: "domains-routing-rules",
      title: "Domains · routing rules",
      note: "Redirects, rewrites and response headers",
      route: at("domains?tab=routing-rules"),
    },
    {
      id: "environment-resources",
      title: "Environment · resources",
      note: "Memory, CPU and process limits",
      route: at("environment"),
      setup: holdReady,
      after: (doc) => click(doc, '[role="tab"]', "Resources"),
    },
    {
      id: "environment-variables",
      title: "Environment · variables",
      note: "Env groups, variables, secrets and bindings",
      route: at("environment?tab=variables"),
    },
    {
      id: "environment-compare",
      title: "Environment · compare",
      note: "Production variables diffed against staging",
      route: at("environment?tab=variables&compare=1"),
    },
    {
      id: "environment-permissions",
      title: "Environment · permissions",
      note: "Deny rules narrowing project access",
      route: at("environment"),
      setup: holdReady,
      after: (doc) => click(doc, '[role="tab"]', "Permissions"),
    },
    {
      id: "traffic-24h",
      title: "Traffic · 24 hours",
      note: "Stored minute rollups with deployment markers",
      route: at("traffic"),
      setup: holdReady,
      after: (doc) => click(doc, ".traffic-window button", "24 hours"),
    },
    {
      id: "traffic-staging",
      title: "Traffic · staging",
      note: "Non-production environments show stored rollups",
      route: at(`traffic?environment=${ids.staging}`),
    },
    {
      id: "requests-detail",
      title: "Requests · detail",
      note: "Captured request with headers and body",
      route: at("requests"),
      setup: holdReady,
      after: (doc) => click(doc, ".requests-table-wrap tbody tr"),
    },
    {
      id: "source-external-config",
      title: "Source · external config",
      note: "vercel.json and Procfile settings preview",
      route: at("source"),
      setup: holdReady,
      after: async (doc) => {
        await click(doc, "button", "Check source");
        await new Promise((done) => setTimeout(done, 200));
        doc.querySelector(".source-external-config")?.scrollIntoView();
      },
    },
    {
      id: "containers-oom",
      title: "Containers · OOM kill",
      note: "Worker was killed for exceeding its memory limit",
      route: at("containers"),
      setup: (world) =>
        world.server.onLive("oom", {
          events: [
            {
              id: 41,
              project_id: ids.project,
              environment_id: ids.production,
              app_id: "ctr_worker",
              deployment_id: "rel_06",
              container: "storefront-worker-1",
              exit_code: 137,
              memory_limit_bytes: 1024 * 1024 * 1024,
              finished_at: new Date(NOW - 38 * 60_000).toISOString(),
              detected_at: Math.floor((NOW - 38 * 60_000) / 1000),
            },
          ],
        }),
    },
  ],
});

export default [pages, states];
