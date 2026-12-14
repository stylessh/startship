import { defineFlow } from "../define";
import { delayed } from "../mock/runtime";
import { ids, type World } from "../mock/world";

const at = (section = "", workspace = ids.workspace) =>
  `/workspace/${workspace}${section ? `/${section}` : ""}`;
/** The Personal workspace has no projects, services or anything else. */
const empty = (section = "") => at(section, "ws_personal");

/**
 * Hold the frame's "ready" flag back until `after` has run, so screenshots
 * capture the state reached by clicking. `system/update` is a background
 * sidebar query.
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
  feature: "Workspace",
  flow: "Pages",
  order: 30,
  frames: [
    { id: "projects", title: "Projects", route: at() },
    { id: "map", title: "Map", route: at("map") },
    { id: "services", title: "Services", route: at("services") },
    { id: "apps", title: "Apps", route: at("apps") },
    { id: "marketplace", title: "Marketplace", route: at("apps/marketplace") },
    { id: "build-bot", title: "Build bot", route: at("build-bot") },
    { id: "networks", title: "Networks", route: at("networks") },
    { id: "env-groups", title: "Environment groups", route: at("env-groups") },
    { id: "volumes", title: "Volumes", route: at("volumes") },
    { id: "backups", title: "Backups", route: at("backups") },
    { id: "certificates", title: "Certificates", route: at("certificates") },
    { id: "domains", title: "Domains", route: at("domains") },
    { id: "firewall", title: "Firewall", route: at("firewall") },
    { id: "integrations", title: "Integrations", route: at("integrations") },
    { id: "members", title: "Members", route: at("members") },
    { id: "activity", title: "Activity", route: at("activity") },
    { id: "settings", title: "Settings", route: at("settings") },
  ],
});

const details = defineFlow({
  feature: "Workspace",
  flow: "Details",
  order: 31,
  frames: [
    {
      id: "service-detail",
      title: "Service · main-db",
      note: "PostgreSQL connection details and attached projects",
      route: at("services/svc_postgres"),
    },
    {
      id: "service-backups",
      title: "Service · backups",
      note: "Backup policy and catalog for one service",
      route: at("services/svc_postgres?tab=backups"),
    },
    {
      id: "app-detail",
      title: "App · analytics",
      note: "Plausible with three containers and a domain",
      route: at("apps/app_plausible"),
    },
    {
      id: "marketplace-entry",
      title: "Marketplace · n8n",
      note: "Install form for a catalog recipe",
      route: at("apps/marketplace/n8n"),
    },
    {
      id: "build-bot-runs",
      title: "Build bot · runs",
      note: "Tag build in progress with its live log",
      route: at("build-bot/bb_cli/runs"),
    },
    {
      id: "build-bot-workflow",
      title: "Build bot · workflow",
      note: "Test and build tasks",
      route: at("build-bot/bb_cli/workflow"),
    },
    {
      id: "build-bot-artifacts",
      title: "Build bot · artifacts",
      note: "Published versions with checksums",
      route: at("build-bot/bb_cli/artifacts"),
    },
    {
      id: "firewall-rules",
      title: "Firewall · rules",
      note: "Managed detectors and custom rules",
      route: at("firewall/rules"),
    },
    {
      id: "firewall-limits",
      title: "Firewall · limits",
      note: "Request size and per-IP limits",
      route: at("firewall/limits"),
    },
    {
      id: "firewall-lists",
      title: "Firewall · IP lists",
      note: "Allow and block lists with expiring entries",
      route: at("firewall/lists"),
    },
    {
      id: "integrations-repositories",
      title: "Integrations · repositories",
      note: "Repositories visible to the acme installation",
      route: at("integrations"),
      setup: holdReady,
      after: (doc) => click(doc, "button", "Repositories"),
    },
    {
      id: "settings-gitops",
      title: "Settings · GitOps",
      note: "Workspace config reconciled from a repository",
      route: at("settings?section=gitops"),
    },
  ],
});

const emptyStates = defineFlow({
  feature: "Workspace",
  flow: "Empty workspace",
  order: 32,
  frames: [
    { id: "projects", title: "Projects · empty", route: empty() },
    { id: "map", title: "Map · empty", route: empty("map") },
    { id: "services", title: "Services · empty", route: empty("services") },
    { id: "apps", title: "Apps · empty", route: empty("apps") },
    { id: "networks", title: "Networks · empty", route: empty("networks") },
    { id: "volumes", title: "Volumes · empty", route: empty("volumes") },
    { id: "backups", title: "Backups · empty", route: empty("backups") },
    {
      id: "certificates",
      title: "Certificates · empty",
      route: empty("certificates"),
    },
    { id: "domains", title: "Domains · empty", route: empty("domains") },
    {
      id: "integrations",
      title: "Integrations · empty",
      route: empty("integrations"),
    },
    { id: "build-bot", title: "Build bot · empty", route: empty("build-bot") },
    {
      id: "env-groups",
      title: "Env groups · empty",
      route: empty("env-groups"),
    },
  ],
});

export default [pages, details, emptyStates];
