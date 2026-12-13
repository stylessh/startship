/**
 * System and account fixtures: a self-hosted Startship control plane with a
 * local executor plus a few enrolled agents, router/dashboard HTTPS config,
 * platform policies, a GitHub App, a detected Coolify install, and the
 * signed-in admin's sessions, tokens and activity.
 */
import type {
  AccessToken,
  AccountSession,
  ActivityEntry,
  DashboardConfig,
  GitHubAppSettings,
  MigrationDetectedPlatform,
  MigrationJob,
  NetworkInterface,
  PlatformPolicies,
  RouterConfig,
  UpdateInfo,
} from "../../../services/types";
import type { NetworkStatus } from "../../../services/firewall";
import { fail, NEVER } from "../runtime";
import { ago, ids, NOW, type World } from "../world";

const GiB = 2 ** 30;
const sec = (minutes: number) => Math.floor((NOW - minutes * 60_000) / 1000);
const ahead = (minutes: number) =>
  new Date(NOW + minutes * 60_000).toISOString();
/** Deterministic wobble in [-1, 1] for synthetic telemetry. */
const wave = (i: number, seed = 1) =>
  Math.sin(i * 0.7 * seed + seed) * 0.6 + Math.sin(i * 0.23 + seed * 2) * 0.4;

export const SESSION_ID = "ses_7c1f9a2e4b6d";
const CONFIG = "/etc/startship/config/startship.toml";

/** Install `info` as both the HTTP answer and the live snapshot. */
export function setUpdateInfo(world: World, info: UpdateInfo) {
  world.server.get("system/update", info).onLive("system_update", info);
}

/**
 * Built lazily: fixture modules load while `world.ts` is still initializing,
 * so `ago()`/`NOW` cannot be used at module scope.
 */
export function systemData() {
  const updateInfo: UpdateInfo = {
    current: "0.24.0",
    commit: "3e9b1f4",
    latest: "0.24.0",
    update_available: false,
    development: false,
    release_url: "https://github.com/startship/startship/releases/tag/v0.24.0",
    checked_at: ago(42),
    self_update: true,
  };

  /** An "update available" state for /system/updates and the sidebar link. */
  const updateAvailable: UpdateInfo = {
    ...updateInfo,
    latest: "0.25.0",
    update_available: true,
    release_url: "https://github.com/startship/startship/releases/tag/v0.25.0",
    notes: [
      "## Highlights",
      "",
      "- **Canary rollouts** can now promote automatically when error rate and p95 latency stay within budget.",
      "- **Node agents** report Docker storage and reclaimable space to the control plane.",
      "- The **network firewall** supports country rules scoped to router ports only.",
      "",
      "## Fixes",
      "",
      "- Preview environments no longer keep stale DNS records after a pull request is closed.",
      "- Backups to S3-compatible destinations retry on `SlowDown` responses.",
      "- The dashboard reconnects faster after the daemon restarts.",
      "",
      "Full changelog: v0.24.0...v0.25.0",
    ].join("\n"),
  };

  const interfaces: NetworkInterface[] = [
    { name: "lo", addresses: ["127.0.0.1", "::1"], up: true, loopback: true },
    {
      name: "eth0",
      addresses: ["203.0.113.24", "2001:db8:41::24"],
      up: true,
      loopback: false,
    },
    { name: "wg0", addresses: ["10.80.0.1"], up: true, loopback: false },
    { name: "docker0", addresses: ["172.17.0.1"], up: true, loopback: false },
  ];

  const dashboard: DashboardConfig = {
    dashboard_listen: ["127.0.0.1:9000", "10.80.0.1:9000"],
    dashboard_domain: "ship.acme.dev",
    trusted_proxies: ["127.0.0.1/32", "10.80.0.0/24"],
    https: {
      configured: true,
      active: true,
      status: "active",
      acme_email: "ops@acme.dev",
      issuer: "Let's Encrypt R11",
      not_after: "2027-02-28",
      router_enabled: true,
    },
    config_path: CONFIG,
  };

  const router: RouterConfig = {
    enabled: true,
    http_listen: [":80"],
    https_listen: [":443"],
    config_path: CONFIG,
    overridden: [],
  };

  const policies: PlatformPolicies = {
    git_source: { allow_local: false, allow_private_network: true },
    domains: {
      require_dns_verification: true,
      restrict_project_domains: true,
      admin_bypass: true,
    },
  };

  const networkFirewall: NetworkStatus = {
    enabled: true,
    available: true,
    rules: [
      {
        id: "nfw_01",
        kind: "cidr",
        value: "45.155.205.0/24",
        ports: "all",
        note: "SSH brute force from this range (fail2ban escalation)",
      },
      {
        id: "nfw_02",
        kind: "ip",
        value: "198.51.100.77",
        ports: "router",
        expires_at: ahead(60 * 20),
        note: "Scraper hammering /api/products",
      },
      {
        id: "nfw_03",
        kind: "country",
        value: "KP",
        ports: "all",
        note: "Compliance",
      },
      {
        id: "nfw_04",
        kind: "ip",
        value: "2001:db8:dead::1f",
        ports: "router",
        expires_at: ahead(60 * 24 * 6),
        note: "Credential stuffing against storefront login",
      },
      {
        id: "nfw_05",
        kind: "cidr",
        value: "192.0.2.0/27",
        ports: "all",
        note: "",
      },
    ],
  };

  const githubApp: GitHubAppSettings = {
    configured: true,
    app_id: 1048213,
    slug: "acme-startship",
    client_id: "Iv23liQx7pV2mN8kR4tA",
    has_client_secret: true,
    updated_at: sec(60 * 24 * 21),
    integrations: 2,
    webhook_url: "https://ship.acme.dev/api/webhooks/github/app",
    callback_url: "https://ship.acme.dev/api/integrations/github/callback",
    settings_url:
      "https://github.com/organizations/acme/settings/apps/acme-startship",
    permissions: [
      "Contents: Read-only",
      "Metadata: Read-only",
      "Pull requests: Read-only",
    ],
    events: ["Push", "Delete", "Pull request"],
  };

  /* ---------------------------------------------------------------- nodes */

  interface Node {
    id: string;
    name: string;
    kind: string;
    state: string;
    version?: string;
    protocol?: number;
    last_seen_at?: number;
    capabilities: { architecture?: string; docker?: boolean };
    capacity: {
      cpus?: number;
      memory_bytes?: number;
      disk_free_bytes?: number;
    };
    workspaces?: string[];
  }

  const nodes: Node[] = [
    {
      id: "local",
      name: "ship-01 (control plane)",
      kind: "local",
      state: "ready",
      version: "0.24.0",
      last_seen_at: sec(0),
      capabilities: { architecture: "amd64", docker: true },
      capacity: { cpus: 8, memory_bytes: 32 * GiB, disk_free_bytes: 212 * GiB },
    },
    {
      id: "node_fra2",
      name: "fra-worker-2",
      kind: "agent",
      state: "ready",
      version: "0.24.0",
      protocol: 3,
      last_seen_at: sec(0.2),
      capabilities: { architecture: "amd64", docker: true },
      capacity: {
        cpus: 16,
        memory_bytes: 64 * GiB,
        disk_free_bytes: 640 * GiB,
      },
      workspaces: [ids.workspace],
    },
    {
      id: "node_arm1",
      name: "arm-builder-1",
      kind: "agent",
      state: "ready",
      version: "0.24.0",
      protocol: 3,
      last_seen_at: sec(0.4),
      capabilities: { architecture: "arm64", docker: true },
      capacity: { cpus: 4, memory_bytes: 24 * GiB, disk_free_bytes: 96 * GiB },
      workspaces: [ids.workspace, "ws_personal"],
    },
    {
      id: "node_ams1",
      name: "ams-edge-1",
      kind: "agent",
      state: "draining",
      version: "0.23.2",
      protocol: 3,
      last_seen_at: sec(1),
      capabilities: { architecture: "amd64", docker: true },
      capacity: { cpus: 2, memory_bytes: 4 * GiB, disk_free_bytes: 18 * GiB },
      workspaces: [ids.workspace],
    },
    {
      id: "node_gpu1",
      name: "gpu-inference-1",
      kind: "agent",
      state: "planned",
      capabilities: {},
      capacity: {},
      workspaces: [ids.workspace],
    },
  ];

  /* ------------------------------------------------------------ telemetry */

  function telemetry() {
    const total = { memory: 32 * GiB, disk: 480 * GiB };
    const history = Array.from({ length: 60 }, (_, i) => ({
      at: new Date(NOW - (59 - i) * 2000).toISOString(),
      cpu_percent: 23 + wave(i, 1.3) * 9 + (i > 44 && i < 50 ? 18 : 0),
      memory: {
        used_bytes: Math.round((13.4 + wave(i, 0.4) * 0.6) * GiB),
        total_bytes: total.memory,
      },
      disk: {
        used_bytes: Math.round((268 + i * 0.01) * GiB),
        total_bytes: total.disk,
      },
    }));
    return {
      disk_path: "/var/lib/startship",
      history,
      docker: {
        at: ago(0.2),
        storage: [
          {
            type: "Images",
            size_bytes: 18.6 * GiB,
            reclaimable_bytes: 6.2 * GiB,
          },
          {
            type: "Containers",
            size_bytes: 1.4 * GiB,
            reclaimable_bytes: 0.1 * GiB,
          },
          {
            type: "Local Volumes",
            size_bytes: 42.8 * GiB,
            reclaimable_bytes: 3.9 * GiB,
          },
          {
            type: "Build Cache",
            size_bytes: 9.3 * GiB,
            reclaimable_bytes: 7.7 * GiB,
          },
        ].map((s) => ({
          ...s,
          size_bytes: Math.round(s.size_bytes),
          reclaimable_bytes: Math.round(s.reclaimable_bytes),
        })),
        builder_cache: {
          type: "Project builder cache",
          size_bytes: Math.round(4.1 * GiB),
          reclaimable_bytes: Math.round(2.6 * GiB),
        },
        containers: [
          [
            "startship-storefront-web-8f3c2a1",
            "storefront",
            "Project",
            11.8,
            612,
          ],
          [
            "startship-svc-postgres-main",
            "postgres-main",
            "Service",
            6.4,
            1840,
          ],
          ["startship-api-api-4e1b77c", "api", "Project", 4.9, 388],
          ["startship-svc-redis-cache", "redis-cache", "Service", 1.7, 96],
          ["startship-app-plausible", "plausible", "App", 1.2, 702],
          ["startship-svc-minio-assets", "minio-assets", "Service", 0.6, 214],
        ].map(([name, owner, owner_type, cpu, mem]) => ({
          name: name as string,
          owner: owner as string,
          owner_type: owner_type as string,
          cpu_percent: cpu as number,
          memory_bytes: (mem as number) * 2 ** 20,
        })),
      },
    };
  }

  /** Ten one-minute rollups ending at NOW for the node "Host trends" chart. */
  function nodeMetrics() {
    const step = 60;
    const to = Math.ceil(NOW / 1000 / step) * step;
    const from = to - 600;
    const points = Array.from({ length: 10 }, (_, i) => {
      const at = from + (i + 1) * step;
      const sample = (metric: string, value: number) => ({
        at,
        metric,
        labels: {},
        count: 30,
        sum: value * 30,
        min: value * 0.8,
        max: value * 1.2,
        partial: i === 9,
      });
      return [
        sample("cpu.percent", 24 + wave(i, 1.7) * 8),
        sample("memory.bytes", (13.3 + wave(i, 0.5) * 0.5) * GiB),
        sample("disk.bytes", (268 + i * 0.02) * GiB),
      ];
    }).flat();
    return { from, to, step, points, dropped_samples: 0 };
  }

  /* ----------------------------------------------------------- migrations */

  const migrationPlatforms: MigrationDetectedPlatform[] = [
    {
      platform: "coolify",
      name: "Coolify",
      detected: true,
      status: "detected",
      data_dir: "/data/coolify",
      db_container: "coolify-db",
      warnings: ["2 resources use Coolify-only build packs and need review."],
      projects: [
        {
          id: "cfy_app_marketing",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Websites",
          environment: "production",
          name: "marketing-site",
          source_kind: "git",
          git_url: "https://github.com/acme/marketing-site.git",
          branch: "main",
          build_type: "nixpacks",
          port: 3000,
          env_keys: ["NEXT_PUBLIC_API_URL", "PLAUSIBLE_DOMAIN"],
          env_count: 6,
          domains: [
            { host: "acme.dev", https: true },
            { host: "www.acme.dev", https: true },
          ],
          log_count: 248,
          compatible: true,
        },
        {
          id: "cfy_app_billing",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Internal",
          environment: "production",
          name: "billing-worker",
          source_kind: "git",
          git_url: "https://github.com/acme/billing.git",
          branch: "main",
          build_type: "dockerfile",
          dockerfile: "Dockerfile",
          port: 8080,
          env_count: 11,
          volumes: [
            {
              source_type: "volume",
              source_name: "billing-exports",
              mount_path: "/data/exports",
            },
          ],
          log_count: 1032,
          linked_services: ["cfy_db_billing"],
          compatible: true,
        },
        {
          id: "cfy_app_legacy",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Internal",
          environment: "staging",
          name: "legacy-admin",
          source_kind: "image",
          docker_image: "ghcr.io/acme/legacy-admin:2.1",
          port: 80,
          env_count: 3,
          log_count: 0,
          compatible: true,
          warnings: ["Uses a static build pack; imported as a Docker image."],
        },
      ],
      services: [
        {
          id: "cfy_db_billing",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Internal",
          name: "billing-postgres",
          engine: "postgres",
          raw_engine: "standalone-postgresql",
          image: "postgres:16-alpine",
          version: "16.4",
          external_port: 5433,
          config_keys: ["POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD"],
          volumes: [
            {
              source_type: "volume",
              source_name: "postgres-data-billing",
              mount_path: "/var/lib/postgresql/data",
            },
          ],
          compatible: true,
        },
        {
          id: "cfy_redis_queue",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Internal",
          name: "queue-redis",
          engine: "redis",
          raw_engine: "standalone-redis",
          image: "redis:7.2",
          version: "7.2.5",
          compatible: true,
        },
        {
          id: "cfy_clickhouse",
          platform: "coolify",
          source_org: "Acme",
          source_project: "Websites",
          name: "analytics-clickhouse",
          raw_engine: "standalone-clickhouse",
          image: "clickhouse/clickhouse-server:24.3",
          compatible: false,
          warnings: ["ClickHouse is not in the Startship service catalog."],
        },
      ],
    },
    {
      platform: "dokploy",
      name: "Dokploy",
      detected: false,
      status: "not_found",
      projects: [],
      services: [],
    },
    {
      platform: "openship",
      name: "Openship",
      detected: false,
      status: "not_found",
      projects: [],
      services: [],
    },
  ];

  const migrationJobs: MigrationJob[] = [
    {
      id: "mig_02",
      platform: "coolify",
      mode: "cherry_pick",
      status: "completed_with_warnings",
      target_workspace_id: ids.workspace,
      target_workspace_name: "Acme",
      created_by: "alan",
      started_at: ago(60 * 26),
      finished_at: ago(60 * 26 - 4),
      projects: [
        {
          source_id: "cfy_app_docs",
          source_name: "docs",
          project_id: "prj_docs",
          project_name: "docs",
          workspace_id: ids.workspace,
          volumes_copied: 0,
          domains_imported: 1,
          env_count: 4,
          logs_imported: 120,
          status: "completed",
        },
      ],
      services: [
        {
          source_id: "cfy_db_docs",
          source_name: "docs-search",
          engine: "meilisearch",
          volumes_copied: 1,
          attached_projects: 0,
          status: "warning",
          warnings: ["Meilisearch master key was regenerated."],
        },
      ],
      logs: [
        "Target workspace: Acme (ws_acme)",
        "Migrating service docs-search (meilisearch)...",
        "  copied volume meili-data (412 MiB)",
        "  warning: master key regenerated",
        "Migrating project docs...",
        "  imported 4 environment variables",
        "  imported domain docs.acme.dev",
        "  imported 120 log lines",
        "Migration finished with status: completed_with_warnings",
      ],
      warnings: ["Meilisearch master key was regenerated."],
    },
    {
      id: "mig_01",
      platform: "coolify",
      mode: "all",
      status: "failed",
      target_workspace_name: "Coolify import",
      created_by: "alan",
      started_at: ago(60 * 27),
      finished_at: ago(60 * 27 - 1),
      projects: [],
      services: [],
      logs: ["Connecting to coolify-db...", "Reading applications table..."],
      error: 'coolify-db: password authentication failed for user "coolify"',
    },
  ];

  /* --------------------------------------------------------------- account */

  const sessions: AccountSession[] = [
    {
      id: SESSION_ID,
      ip: "203.0.113.58",
      user_agent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      logged_at: ago(60 * 5),
      last_activity_at: ago(0),
      expires_at: ahead(60 * 24 * 30),
    },
    {
      id: "ses_3b80d1c7a95e",
      ip: "10.80.0.6",
      user_agent: "startship-cli/0.24.0 (linux; amd64)",
      logged_at: ago(60 * 24 * 3),
      last_activity_at: ago(18),
      expires_at: ahead(60 * 24 * 27),
    },
    {
      id: "ses_e2a64f0b1c38",
      ip: "198.51.100.14",
      user_agent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      logged_at: ago(60 * 24 * 6),
      last_activity_at: ago(60 * 22),
      expires_at: ahead(60 * 24 * 24),
    },
    {
      id: "ses_91d7c4e0f2ab",
      ip: "192.0.2.201",
      user_agent:
        "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
      logged_at: ago(60 * 24 * 12),
      last_activity_at: ago(60 * 24 * 9),
      expires_at: ahead(60 * 24 * 18),
    },
  ];

  const tokens: AccessToken[] = [
    {
      id: "tok_ci",
      name: "GitHub Actions deploy",
      prefix: "ss_9fK2",
      all_workspaces: false,
      workspaces: [ids.workspace],
      access: "operate",
      api: true,
      mcp: false,
      created_at: ago(60 * 24 * 34),
      expires_at: ahead(60 * 24 * 56),
      last_used_at: ago(12),
      last_used_ip: "140.82.112.4",
      last_user_agent: "startship-cli/0.24.0 (linux; amd64)",
    },
    {
      id: "tok_claude",
      name: "Claude Code",
      prefix: "ss_Qm7x",
      all_workspaces: true,
      workspaces: [],
      access: "admin",
      api: false,
      mcp: true,
      created_at: ago(60 * 24 * 9),
      last_used_at: ago(60 * 3),
      last_used_ip: "203.0.113.58",
      last_user_agent: "claude-code/2.1.4",
    },
    {
      id: "tok_grafana",
      name: "Grafana scrape",
      prefix: "ss_a41L",
      all_workspaces: false,
      workspaces: [ids.workspace, "ws_personal"],
      access: "operate",
      api: true,
      mcp: false,
      created_at: ago(60 * 24 * 80),
      expires_at: ahead(60 * 24 * 285),
    },
  ];

  let activityId = 1000;
  const entry = (
    minutes: number,
    action: string,
    target: string,
    extra: Partial<ActivityEntry> = {},
  ): ActivityEntry => ({
    id: activityId--,
    at: ago(minutes),
    actor: "alan",
    actor_id: ids.user,
    action,
    target,
    scope: "account",
    scope_id: ids.user,
    source: "session",
    session_id: SESSION_ID,
    ...extra,
  });

  const accountActivity: ActivityEntry[] = [
    entry(6, "project.deploy", "storefront"),
    entry(12, "project.deploy", "api", {
      source: "token",
      session_id: undefined,
      token_id: "tok_ci",
      token: "GitHub Actions deploy",
    }),
    entry(18, "project.redeploy", "api", { session_id: "ses_3b80d1c7a95e" }),
    entry(60 * 3, "service.restart", "redis-cache", {
      source: "token",
      session_id: undefined,
      token_id: "tok_claude",
      token: "Claude Code",
    }),
    entry(60 * 5, "session.login", "Signed in"),
    entry(60 * 24 * 2, "account.update", "Account settings"),
    entry(60 * 24 * 3, "session.login", "Signed in", {
      session_id: "ses_3b80d1c7a95e",
    }),
    entry(60 * 24 * 4, "firewall.rule.create", "198.51.100.77", {
      source: "local_socket",
      session_id: undefined,
    }),
    entry(60 * 24 * 9, "token.create", "Claude Code"),
    entry(60 * 24 * 11, "token.revoke", "Old laptop CLI"),
    entry(60 * 24 * 12, "session.logout", "Signed out", {
      session_id: "ses_91d7c4e0f2ab",
    }),
  ];

  const audit: ActivityEntry[] = [
    ["alan", 6, "project.deploy", "storefront", "project", ids.project],
    ["github-actions", 12, "project.deploy", "api", "project", "prj_api"],
    [
      "maya",
      31,
      "domain.create",
      "checkout.acme.dev",
      "workspace",
      ids.workspace,
    ],
    [
      "maya",
      48,
      "environment.secrets.update",
      "storefront · Production",
      "project",
      ids.project,
    ],
    ["", 75, "system.policies", "platform policies", "platform", ""],
    [
      "alan",
      60 * 2,
      "firewall.rule.create",
      "45.155.205.0/24",
      "workspace",
      ids.workspace,
    ],
    [
      "jonas",
      60 * 3,
      "service.create",
      "postgres-main",
      "workspace",
      ids.workspace,
    ],
    [
      "alan",
      60 * 4,
      "assignment.create",
      "jonas → Developer",
      "workspace",
      ids.workspace,
    ],
    ["alan", 60 * 6, "role.update", "Developer", "platform", ""],
    [
      "priya",
      60 * 9,
      "backup_destination.create",
      "Backblaze B2 (eu-central)",
      "workspace",
      ids.workspace,
    ],
    ["alan", 60 * 20, "github_app.test", "acme-startship", "platform", ""],
    ["alan", 60 * 26, "migration.import", "Coolify → Acme", "platform", ""],
    ["", 60 * 30, "system.prune", "Docker storage", "platform", ""],
    ["alan", 60 * 48, "user.create", "priya", "platform", ""],
    [
      "maya",
      60 * 50,
      "project.delete",
      "promo-2025",
      "workspace",
      ids.workspace,
    ],
    ["alan", 60 * 72, "workspace.create", "Personal", "platform", ""],
  ].map(([actor, minutes, action, target, scope, scope_id], i) => ({
    id: 5000 - i,
    at: ago(minutes as number),
    actor: actor as string,
    actor_id: actor ? `usr_${actor}` : "",
    action: action as string,
    target: target as string,
    scope: scope as string,
    scope_id: scope_id as string,
    source:
      actor === "github-actions" ? "token" : actor ? "session" : undefined,
  }));
  return {
    updateInfo,
    updateAvailable,
    interfaces,
    dashboard,
    router,
    policies,
    networkFirewall,
    githubApp,
    nodes,
    telemetry,
    nodeMetrics,
    migrationPlatforms,
    migrationJobs,
    sessions,
    tokens,
    accountActivity,
    audit,
  };
}

/* --------------------------------------------------------------- install */

export function installSystemFixtures(world: World) {
  const { server, db } = world;
  const {
    updateInfo,
    interfaces,
    dashboard,
    router,
    policies,
    networkFirewall,
    githubApp,
    nodes,
    telemetry,
    nodeMetrics,
    migrationPlatforms,
    migrationJobs,
    sessions,
    tokens,
    accountActivity,
    audit,
  } = systemData();
  server.version = { version: "0.24.0", commit: "3e9b1f4" };
  db.user.session_id = SESSION_ID;
  if (!db.user.permissions?.includes("system.observability.manage"))
    db.user.permissions = [
      ...(db.user.permissions ?? []),
      "system.observability.manage",
    ];

  // Node metrics share the "metrics" topic with project/service charts, so
  // chain to whatever a domain fixture registered earlier.
  const previousMetrics = server.liveHandler("metrics");

  setUpdateInfo(world, updateInfo);
  server
    .on("POST", "refresh", () => fail(401, "Not signed in"))
    .get("system/interfaces", { interfaces })
    .get("system/dashboard", dashboard)
    .on("PUT", "system/dashboard", ({ body }) => ({
      ...dashboard,
      ...(body as object),
    }))
    .get("system/router", router)
    .on("PUT", "system/router", ({ body }) => ({
      ...router,
      ...(body as object),
    }))
    .get("system/policies", policies)
    .get("system/network-firewall", networkFirewall)
    .get("system/github-app", githubApp)
    .on("POST", "system/github-app/test", {
      ok: true,
      installations: 2,
      slug: githubApp.slug,
    })
    .get("system/nodes", { nodes, enrollment_enabled: true })
    .get("system/nodes/:id/metrics", nodeMetrics)
    .get("system/observability", {
      version: 3,
      minute_days: 2,
      hour_days: 30,
      log_days: 14,
      log_bytes: 2 * GiB,
      effective: {
        minute_days: 2,
        hour_days: 30,
        log_days: 14,
        log_bytes: 2 * GiB,
      },
      export: {
        enabled: true,
        endpoint: "https://otel.acme.dev:4318",
        workspaces: [ids.workspace],
        include_node: true,
        include_logs: false,
        has_credential: true,
      },
    })
    .get("system/migrations/detect", { platforms: migrationPlatforms })
    .get("system/migrations/jobs", { jobs: migrationJobs })
    .on("POST", "system/prune", {
      reclaimed_bytes: Math.round(13.9 * GiB),
    })
    .get("me/sessions", sessions)
    .get("me/tokens", tokens);

  server
    .onLive("system_dashboard", dashboard)
    .onLive("system_router", router)
    .onLive("system_policies", policies)
    .onLive("system_migrations", { jobs: migrationJobs })
    .onLive("system_telemetry", telemetry)
    .onLive("nodes", { nodes, enrollment_enabled: true })
    .onLive("metrics", (spec) =>
      "node_id" in spec ? nodeMetrics() : (previousMetrics?.(spec) ?? NEVER),
    )
    .onLive("account_sessions", sessions)
    .onLive("account_tokens", tokens)
    .onLive("account_activity", accountActivity)
    .onLive("audit_activity", audit);
}
