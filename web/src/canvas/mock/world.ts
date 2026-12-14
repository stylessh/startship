/**
 * The base "world" every frame starts from: one signed-in admin, one
 * workspace, one healthy project. Frames mutate `world.db` or register
 * handlers on `world.server` in their `setup` to reach a specific state.
 */
import type {
  Container,
  DeploymentEnvironment,
  DomainRoute,
  Preview,
  Project,
  ProjectStrategy,
  Release,
  User,
  Workspace,
} from "../../services/types";
import { MockServer } from "./runtime";
import { installFixtures } from "./fixtures";

export const ALL_PERMISSIONS = [
  "activity.view",
  "apps.manage",
  "audit.view",
  "backup_destinations.manage",
  "backups.download",
  "backups.manage",
  "backups.restore",
  "backups.view",
  "containers.exec",
  "deploy",
  "deployment_hooks.manage",
  "deployment_hooks.retry",
  "domains.manage",
  "environment.access.manage",
  "environment.promote",
  "environment.secrets.manage",
  "environments.manage",
  "files.read",
  "files.write",
  "firewall.view",
  "firewall.manage",
  "integrations.view",
  "integrations.manage",
  "logs.view",
  "members.manage",
  "network.firewall",
  "networks.manage",
  "nodes.manage",
  "nodes.view",
  "nodes.upgrade",
  "observability.manage",
  "placement.manage",
  "project.delete",
  "project.environment",
  "project.settings",
  "project.source",
  "project.view",
  "projects.create",
  "roles.manage",
  "services.manage",
  "services.metrics.view",
  "system.observability.manage",
  "traffic.view",
  "users.manage",
  "workspace.domains",
  "workspace.manage",
  "workspaces.create",
];

/** Fixed reference time so frames are deterministic for pixel diffs. */
export const NOW = Date.parse("2026-12-13T15:30:00Z");
export const ago = (minutes: number) =>
  new Date(NOW - minutes * 60_000).toISOString();

export const ids = {
  user: "usr_alan",
  workspace: "ws_acme",
  project: "prj_storefront",
  production: "env_production",
  staging: "env_staging",
  container: "ctr_web",
};

export function buildLog(
  kind: "ready" | "building" | "failed" | "long",
  commit = "8f3c2a1",
) {
  const head = [
    `Cloning https://github.com/acme/storefront.git (main @ ${commit})`,
    "Resolved commit 8f3c2a1d94e07b6a5c1f2e3d4b5a69788c0d1e2f",
    "==> 1/3 Build (nixpacks)",
    "#1 [internal] load build definition from Dockerfile",
    "#1 transferring dockerfile: 1.21kB done",
    "#2 [internal] load metadata for docker.io/library/node:22-alpine",
    "#3 [1/6] FROM docker.io/library/node:22-alpine@sha256:9fcc1a6da2b9",
    "#4 [2/6] WORKDIR /app",
    "#5 [3/6] COPY package.json package-lock.json ./",
    "#6 [4/6] RUN npm ci --omit=dev",
    "#6 added 412 packages, and audited 413 packages in 9s",
    "#6 found 0 vulnerabilities",
  ];
  if (kind === "building") return head.join("\n") + "\n";
  const build = [
    "#7 [5/6] COPY . .",
    "#8 [6/6] RUN npm run build",
    "#8 > storefront@2.4.0 build",
    "#8 > next build",
    "#8 ▲ Next.js 15.1.0",
    "#8 Creating an optimized production build ...",
  ];
  if (kind === "failed")
    return [
      ...head,
      ...build,
      "#8 Failed to compile.",
      "#8 ./app/checkout/page.tsx:42:7",
      "#8 Type error: Property 'total' does not exist on type 'Cart'.",
      '#8 ERROR: process "/bin/sh -c npm run build" did not complete successfully: exit code: 1',
      "Deployment failed: build step exited with code 1",
      "",
    ].join("\n");
  const done = [
    "#8 ✓ Compiled successfully in 14.2s",
    "#8 ✓ Generating static pages (24/24)",
    "#9 exporting to image",
    "#9 writing image sha256:4b1d0e5f8a2c done",
    "==> 2/3 Test",
    "Running npm test",
    "PASS  app/cart.test.ts (12 tests)",
    "PASS  app/checkout.test.ts (8 tests)",
    "Tests: 20 passed, 20 total",
    "==> 3/3 Start",
    "Starting container web (port 3000)",
    "Container healthy; ready for project activation",
    "Deployment healthy; now serving https://storefront.acme.dev",
  ];
  if (kind === "ready") return [...head, ...build, ...done, ""].join("\n");
  const noise = Array.from({ length: 1800 }, (_, i) => {
    const step = 8;
    const file = `app/(shop)/products/[slug]/variant-${String(i).padStart(4, "0")}.tsx`;
    return i % 97 === 0
      ? `#${step} warn  - ${file}: React Hook useEffect has a missing dependency: 'variant'`
      : `#${step} compiled ${file} (${(i % 37) + 3} modules) in ${(i % 11) * 13 + 4}ms`;
  });
  return [...head, ...build, ...noise, ...done, ""].join("\n");
}

export function createDb() {
  const user: User = {
    id: ids.user,
    username: "alan",
    display_name: "Alan",
    email: "alan@acme.dev",
    platform_admin: true,
    platform_roles: ["platform-admin"],
    permissions: ALL_PERMISSIONS,
  };
  const workspaces: Workspace[] = [
    {
      id: ids.workspace,
      name: "Acme",
      created: ago(60 * 24 * 90),
      permissions: ALL_PERMISSIONS,
    },
    {
      id: "ws_personal",
      name: "Personal",
      created: ago(60 * 24 * 30),
      permissions: ALL_PERMISSIONS,
    },
  ];
  const project: Project = {
    id: ids.project,
    name: "storefront",
    workspace_id: ids.workspace,
    created: ago(60 * 24 * 40),
    git_url: "https://github.com/acme/storefront.git",
    branch: "main",
    build_type: "nixpacks",
    port: 3000,
    auto_deploy: true,
    previews: true,
    uptime_monitoring: true,
    active_deployment: "rel_06",
    permissions: ALL_PERMISSIONS,
  };
  const otherProjects: Project[] = [
    {
      id: "prj_api",
      name: "api",
      workspace_id: ids.workspace,
      created: ago(60 * 24 * 38),
      git_url: "https://github.com/acme/api.git",
      branch: "main",
      port: 8080,
      active_deployment: "rel_api",
      permissions: ALL_PERMISSIONS,
    },
    {
      id: "prj_docs",
      name: "docs",
      workspace_id: ids.workspace,
      created: ago(60 * 24 * 12),
      git_url: "https://github.com/acme/docs.git",
      branch: "main",
      port: 4321,
      sleeping: true,
      permissions: ALL_PERMISSIONS,
    },
  ];
  const environments: DeploymentEnvironment[] = [
    {
      id: ids.production,
      kind: "persistent",
      name: "Production",
      production: true,
      traffic_view: true,
      ref_kind: "default",
      auto_deploy: true,
      state: "enabled",
      version: 3,
      limits: { memory_mb: 1024, cpus: 1 },
    },
    {
      id: ids.staging,
      kind: "persistent",
      name: "Staging",
      production: false,
      traffic_view: true,
      ref_kind: "branch",
      source_ref: "develop",
      auto_deploy: true,
      state: "enabled",
      version: 1,
      limits: { memory_mb: 512 },
    },
  ];
  const commits = [
    "8f3c2a1",
    "c41d9e0",
    "77ab210",
    "e902f4c",
    "1b6d8aa",
    "5aa0c3e",
  ];
  const releases: Release[] = commits.map((commit, i) => ({
    id: `rel_0${6 - i}`,
    project_id: ids.project,
    status: i === 0 ? "ready" : i === 2 ? "failed" : "superseded",
    created: ago(i * 190 + 12),
    commit,
    container_releases: [`crel_${commit}`],
    redeployable: true,
  }));
  const logs: Record<string, string> = Object.fromEntries(
    releases.map((r) => [
      r.id,
      buildLog(r.status === "failed" ? "failed" : "ready", r.commit),
    ]),
  );
  const containers: Container[] = [
    {
      id: ids.container,
      name: "web",
      project_id: ids.project,
      port: 3000,
      status: "running",
      build_type: "nixpacks",
      active_deployment: "crel_8f3c2a1",
      release_id: "rel_06",
    },
  ];
  const routes: DomainRoute[] = [
    {
      id: "rt_primary",
      host: "storefront.acme.dev",
      path_prefix: "/",
      strip_prefix: false,
      port: 3000,
      container_id: ids.container,
      url: "https://storefront.acme.dev",
      force_https: true,
    },
  ];
  const previews: Preview[] = [];
  const strategy: ProjectStrategy = {
    kind: "standard",
    version: 1,
    config: {},
  };
  return {
    user,
    workspaces,
    projects: [project, ...otherProjects],
    environments,
    strategy,
    releases,
    logs,
    containers,
    routes,
    previews,
  };
}
export type Db = ReturnType<typeof createDb>;

export interface World {
  db: Db;
  server: MockServer;
  /** The main project in `db.projects`. */
  project: Project;
}

export function createWorld(): World {
  const db = createDb();
  const server = new MockServer();
  const world: World = {
    db,
    server,
    get project() {
      return db.projects.find((p) => p.id === ids.project)!;
    },
  };
  const byProject = <T extends { project_id: string }>(
    list: T[],
    id: string | null,
  ) => (id ? list.filter((item) => item.project_id === id) : list);

  server
    // Registered in order; anything a frame registers later wins.
    .get("setup", { required: false })
    .get("me", () => db.user)
    .get("system/version", () => server.version)
    .get("system/update", {
      current: "0.24.0",
      latest: "0.24.0",
      available: false,
    })
    .get("workspaces", () => db.workspaces)
    .get("projects", ({ query }) =>
      db.projects.filter(
        (p) => p.workspace_id === (query.get("workspace_id") ?? p.workspace_id),
      ),
    )
    .get("projects/:id", ({ params }) =>
      db.projects.find((p) => p.id === params.id),
    )
    .get("projects/:id/environments", () => db.environments)
    .get("projects/:id/strategy", () => db.strategy)
    .get("projects/:id/previews", () => db.previews)
    .get("containers", ({ query }) =>
      byProject(db.containers, query.get("project_id")),
    )
    .get("releases", ({ query }) =>
      byProject(db.releases, query.get("project_id")),
    )
    .get("releases/:id", ({ params }) => {
      const release = db.releases.find((r) => r.id === params.id);
      return release && { ...release, log: db.logs[release.id] ?? "" };
    })
    .get("routes", ({ query }) =>
      query.get("project_id")
        ? db.routes.filter(() => query.get("project_id") === ids.project)
        : db.routes,
    );

  // Live-only feeds (no HTTP fallback). Quiet, healthy defaults.
  server
    .onLive("canary", () => ({
      stable_deployment_id: "crel_8f3c2a1",
      rollout: null,
      metrics: null,
      can_manage: true,
    }))
    .onLive("oom", { events: [] })
    .onLive("deployment_hooks", []);

  // Domain fixtures (project pages, workspace, system) layer on top.
  installFixtures(world);
  return world;
}
