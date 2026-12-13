/**
 * Workspace fixtures: the "Acme" workspace with its services, volumes,
 * connections, networks, apps, domains, certificates, backups, firewall,
 * integrations, members and settings. Also answers the catalogs and the
 * shared access-control endpoints (roles, permissions, users).
 */
import type { BuildBotProject } from "../../../views/workspace/BuildBotForms";
import type { EnvGroup, EnvGroupDetail } from "../../../services/envGroups";
import type {
  Catalog,
  FirewallEvent,
  FirewallSnapshot,
  IPList,
  Policy,
  Stats,
} from "../../../services/firewall";
import type { RecipeApp, RecipeApps } from "../../../services/recipeApps";
import type {
  ActivityEntry,
  AuditEntry,
  BackupDestination,
  BackupRun,
  BackupTarget,
  Backups,
  Certificate,
  Connection,
  Container,
  DomainGrant,
  Endpoint,
  GitHubIntegration,
  GitHubIntegrations,
  GitHubRepository,
  Member,
  Override,
  Permission,
  Release,
  RestoreRun,
  Role,
  Service,
  User,
  Volume,
  WorkspaceDomain,
  WorkspaceNetwork,
} from "../../../services/types";
import { ALL_PERMISSIONS, NOW, ago, buildLog, ids, type World } from "../world";
import { engines, recipes } from "./workspace-catalog";

/** Built lazily: world.ts imports this module, so nothing here may run at import time. */
function createWorkspaceData() {
  const ws = ids.workspace;
  const GB = 1024 ** 3;
  const MB = 1024 ** 2;
  /** Minutes from now into the future. */
  const ahead = (minutes: number) => ago(-minutes);
  const unix = (minutes: number) => Math.floor((NOW - minutes * 60_000) / 1000);
  const day = 60 * 24;

  /* -------------------------------------------------------------------------- */
  /* Services, volumes, connections, networks                                    */

  const engine = (id: string) => engines.find((e) => e.id === id);

  function service(
    id: string,
    name: string,
    engineId: string,
    version: string,
    config: Record<string, string>,
    extra: Partial<Service> = {},
  ): Service {
    return {
      id,
      workspace_id: ws,
      name,
      engine: engineId,
      definition: engine(engineId),
      version,
      config,
      external_port: 0,
      volume_id: `vol_${name}`,
      status: "running",
      last_error: "",
      container: `startship-svc-${name}`,
      created: ago(day * 60),
      updated: ago(day * 3),
      created_by: "alan",
      ...extra,
    };
  }

  const services: Service[] = [
    service(
      "svc_postgres",
      "main-db",
      "postgresql",
      "17",
      {
        user: "acme",
        password: "pg_8v2Lq0sXr4TfK9wz",
        database: "acme",
      },
      { external_port: 15432, created: ago(day * 88) },
    ),
    service(
      "svc_redis",
      "cache",
      "redis",
      "7.4",
      { password: "rd_c41Hn7Wq2mZ0aPe5" },
      { created: ago(day * 80) },
    ),
    service(
      "svc_search",
      "search",
      "meilisearch",
      "v1.35.0",
      { secret_key: "ms_Yk3Rf9Pq1Lw6Tz8B" },
      { created: ago(day * 41) },
    ),
    service(
      "svc_queue",
      "jobs",
      "rabbitmq",
      "4.1",
      { user: "acme", password: "mq_Jd5Vn2Xs8Kq4Rb7C" },
      { created: ago(day * 36) },
    ),
    service(
      "svc_clickhouse",
      "events",
      "clickhouse",
      "25.3",
      { user: "acme", password: "ch_Qa1Zm6Ty3Ue9Wi0O", database: "events" },
      { status: "stopped", created: ago(day * 14), updated: ago(60 * 26) },
    ),
  ];

  function volume(
    id: string,
    name: string,
    size: number,
    extra: Partial<Volume>,
  ): Volume {
    return {
      id,
      workspace_id: ws,
      name,
      project_id: "",
      mount_path: "",
      service_id: "",
      size_bytes: size,
      size_updated: ago(14),
      created: ago(day * 60),
      created_by: "alan",
      ...extra,
    };
  }

  const volumes: Volume[] = [
    volume("vol_main-db", "main-db-data", 4.6 * GB, {
      service_id: "svc_postgres",
      mount_path: "/var/lib/postgresql/data",
      created: ago(day * 88),
    }),
    volume("vol_cache", "cache-data", 212 * MB, {
      service_id: "svc_redis",
      mount_path: "/data",
      created: ago(day * 80),
    }),
    volume("vol_search", "search-data", 1.3 * GB, {
      service_id: "svc_search",
      mount_path: "/meili_data",
      created: ago(day * 41),
    }),
    volume("vol_jobs", "jobs-data", 96 * MB, {
      service_id: "svc_queue",
      mount_path: "/var/lib/rabbitmq",
      created: ago(day * 36),
    }),
    volume("vol_events", "events-data", 7.9 * GB, {
      service_id: "svc_clickhouse",
      mount_path: "/var/lib/clickhouse",
      created: ago(day * 14),
    }),
    volume("vol_uploads", "storefront-uploads", 1.8 * GB, {
      project_id: ids.project,
      mount_path: "/app/public/uploads",
      created: ago(day * 39),
    }),
    volume("vol_docs_cache", "docs-cache", 340 * MB, {
      project_id: "prj_docs",
      mount_path: "/app/.astro",
      created: ago(day * 11),
    }),
    volume("vol_exports", "legacy-exports", 620 * MB, {
      created: ago(day * 70),
      size_updated: ago(60 * 5),
    }),
  ];

  const pgEnv = (prefix: string, database = "acme") => ({
    [`${prefix}_HOST`]: `${prefix.toLowerCase()}.local`,
    [`${prefix}_PORT`]: "5432",
    [`${prefix}_USER`]: "acme",
    [`${prefix}_PASSWORD`]: "pg_8v2Lq0sXr4TfK9wz",
    [`${prefix}_DATABASE`]: database,
    [`${prefix}_URL`]: `postgres://acme:pg_8v2Lq0sXr4TfK9wz@${prefix.toLowerCase()}.local:5432/${database}`,
  });
  const redisEnv = (prefix: string) => ({
    [`${prefix}_HOST`]: `${prefix.toLowerCase()}.local`,
    [`${prefix}_PORT`]: "6379",
    [`${prefix}_PASSWORD`]: "rd_c41Hn7Wq2mZ0aPe5",
    [`${prefix}_URL`]: `redis://:rd_c41Hn7Wq2mZ0aPe5@${prefix.toLowerCase()}.local:6379`,
  });
  const project = (id: string): Endpoint => ({ kind: "project", id });
  const svc = (id: string): Endpoint => ({ kind: "service", id });
  const app = (id: string): Endpoint => ({ kind: "app", id });

  function connection(
    id: string,
    from: Endpoint,
    to: Endpoint,
    alias: string,
    env: Record<string, string>,
    minutes: number,
  ): Connection {
    return {
      id,
      workspace_id: ws,
      from,
      to,
      alias,
      env,
      created: ago(minutes),
      created_by: "alan",
    };
  }

  const connections: Connection[] = [
    connection(
      "con_store_db",
      project(ids.project),
      svc("svc_postgres"),
      "db",
      pgEnv("DB"),
      day * 39,
    ),
    connection(
      "con_store_cache",
      project(ids.project),
      svc("svc_redis"),
      "cache",
      redisEnv("CACHE"),
      day * 39,
    ),
    connection(
      "con_store_search",
      project(ids.project),
      svc("svc_search"),
      "search",
      {
        SEARCH_HOST: "search.local",
        SEARCH_PORT: "7700",
        SEARCH_URL: "http://search.local:7700",
        SEARCH_SECRET_KEY: "ms_Yk3Rf9Pq1Lw6Tz8B",
      },
      day * 30,
    ),
    connection(
      "con_api_db",
      project("prj_api"),
      svc("svc_postgres"),
      "db",
      pgEnv("DB"),
      day * 37,
    ),
    connection(
      "con_api_cache",
      project("prj_api"),
      svc("svc_redis"),
      "cache",
      redisEnv("CACHE"),
      day * 37,
    ),
    connection(
      "con_api_jobs",
      project("prj_api"),
      svc("svc_queue"),
      "jobs",
      {
        JOBS_HOST: "jobs.local",
        JOBS_PORT: "5672",
        JOBS_USER: "acme",
        JOBS_PASSWORD: "mq_Jd5Vn2Xs8Kq4Rb7C",
        JOBS_URL: "amqp://acme:mq_Jd5Vn2Xs8Kq4Rb7C@jobs.local:5672",
      },
      day * 35,
    ),
    connection(
      "con_docs_search",
      project("prj_docs"),
      svc("svc_search"),
      "search",
      {
        SEARCH_HOST: "search.local",
        SEARCH_PORT: "7700",
        SEARCH_URL: "http://search.local:7700",
        SEARCH_SECRET_KEY: "ms_Yk3Rf9Pq1Lw6Tz8B",
      },
      day * 10,
    ),
    connection(
      "con_n8n_api",
      app("app_n8n"),
      project("prj_api"),
      "api",
      {
        API_HOST: "api.local",
        API_PORT: "8080",
        API_URL: "http://api.local:8080",
      },
      day * 9,
    ),
    connection(
      "con_plausible_events",
      app("app_plausible"),
      svc("svc_clickhouse"),
      "events",
      {
        EVENTS_HOST: "events.local",
        EVENTS_PORT: "8123",
        EVENTS_URL: "http://acme:ch_Qa1Zm6Ty3Ue9Wi0O@events.local:8123/events",
      },
      day * 13,
    ),
  ];

  const networks: WorkspaceNetwork[] = [
    {
      id: "net_backend",
      workspace_id: ws,
      name: "backend",
      members: [
        project("prj_api"),
        project(ids.project),
        svc("svc_postgres"),
        svc("svc_redis"),
        svc("svc_queue"),
      ],
      created: ago(day * 34),
      created_by: "alan",
    },
    {
      id: "net_monitoring",
      workspace_id: ws,
      name: "monitoring",
      members: [app("app_kuma"), project(ids.project), project("prj_api")],
      created: ago(day * 20),
      created_by: "maya",
    },
    {
      id: "net_analytics",
      workspace_id: ws,
      name: "analytics",
      members: [app("app_plausible"), svc("svc_clickhouse")],
      created: ago(day * 13),
      created_by: "maya",
    },
  ];

  /* -------------------------------------------------------------------------- */
  /* Apps                                                                        */

  const recipe = (id: string) => recipes.find((r) => r.id === id)!;
  const apps: RecipeApp[] = [
    {
      id: "app_kuma",
      name: "status",
      recipe: recipe("uptime-kuma"),
      status: "running",
      running: true,
      config: {},
      ports: {},
      domains: [
        {
          id: "adom_kuma",
          host: "uptime.acme.dev",
          endpoint: "web",
          certificate_id: "cert_wildcard",
          force_https: true,
        },
      ],
      containers: { "uptime-kuma": { status: "running", health: "healthy" } },
    },
    {
      id: "app_n8n",
      name: "automations",
      recipe: recipe("n8n"),
      status: "running",
      running: true,
      config: {
        public_url: "https://n8n.acme.dev",
        encryption_key: "n8n_6YbQ2wLp9Hc4",
      },
      ports: {},
      domains: [
        {
          id: "adom_n8n",
          host: "n8n.acme.dev",
          endpoint: "web",
          certificate_id: "cert_wildcard",
          force_https: true,
        },
      ],
      containers: { n8n: { status: "running", health: "healthy" } },
    },
    {
      id: "app_plausible",
      name: "analytics",
      recipe: recipe("plausible"),
      status: "running",
      running: true,
      config: {
        public_url: "https://stats.acme.dev",
        secret_key: "pl_Sx8Ne3Ka0Zr5Dm1Q",
        db_password: "pl_db_Tg7Wu2Yc",
        events_password: "pl_ev_Hn4Jo9Lb",
      },
      ports: {},
      domains: [
        {
          id: "adom_plausible",
          host: "stats.acme.dev",
          endpoint: "web",
          certificate_id: "cert_wildcard",
          force_https: true,
        },
      ],
      containers: {
        postgres: { status: "running", health: "healthy" },
        clickhouse: { status: "running", health: "healthy" },
        plausible: { status: "running", health: "healthy" },
      },
    },
    {
      id: "app_metabase",
      name: "bi",
      recipe: recipe("metabase"),
      status: "stopped",
      running: false,
      config: {
        public_url: "https://bi.acme.dev",
        db_password: "mb_db_Ue6Rq1Vz",
      },
      ports: {},
      domains: [],
      containers: {
        postgres: { status: "exited" },
        metabase: { status: "exited" },
      },
    },
  ];

  /* -------------------------------------------------------------------------- */
  /* Domains and certificates                                                    */

  const domains: WorkspaceDomain[] = [
    {
      id: "dom_acme_dev",
      name: "acme.dev",
      apex: true,
      subdomains: true,
      routes: 6,
      verified: true,
      verified_at: ago(day * 88),
      policies: { apex: "selected", descendants: "all" },
    },
    {
      id: "dom_acmeshop",
      name: "acmeshop.com",
      apex: true,
      subdomains: true,
      routes: 2,
      verified: true,
      verified_at: ago(day * 31),
      policies: { apex: "selected", descendants: "selected" },
    },
    {
      id: "dom_acme_internal",
      name: "internal.acme.dev",
      apex: false,
      subdomains: true,
      routes: 1,
      verified: true,
      verified_at: ago(day * 20),
      policies: { descendants: "restricted" },
    },
    {
      id: "dom_acme_status",
      name: "acme-status.io",
      apex: true,
      subdomains: false,
      routes: 0,
      verified: false,
      verification_record: "_startship-challenge.acme-status.io",
      verification_token: "stsp-verify=4f9c2e71b8d0a35e",
    },
  ];
  const grants: Record<string, DomainGrant[]> = {
    dom_acme_dev: [
      {
        id: "grt_store_apex",
        coverage: "apex",
        project_id: ids.project,
        environment_id: ids.production,
        pattern_kind: "zone",
        pattern: "acme.dev",
      },
    ],
    dom_acmeshop: [
      {
        id: "grt_shop_apex",
        coverage: "apex",
        project_id: ids.project,
        environment_id: ids.production,
        pattern_kind: "zone",
        pattern: "acmeshop.com",
      },
      {
        id: "grt_shop_www",
        coverage: "descendants",
        project_id: ids.project,
        pattern_kind: "host",
        pattern: "www.acmeshop.com",
      },
    ],
  };

  const pem = (cn: string) =>
    [
      "-----BEGIN CERTIFICATE-----",
      "MIIFKzCCBBOgAwIBAgISBHq3c2Wk0mD7pV9xUuQ1fJ8nMA0GCSqGSIb3DQEBCwUA",
      `MDIxCzAJBgNVBAYTAlVTMRYwFAYDVQQKEw1MZXQncyBFbmNyeXB0${btoa(cn).slice(0, 12)}`,
      "-----END CERTIFICATE-----",
    ].join("\n");
  const certificates: Certificate[] = [
    {
      id: "cert_wildcard",
      workspace_id: ws,
      domains: ["acme.dev", "*.acme.dev"],
      source: "acme",
      cert_pem: pem("acme.dev"),
      issuer: "Let’s Encrypt R11",
      not_before: ago(day * 28),
      not_after: ahead(day * 62),
      status: "active",
      auto_renew: true,
    },
    {
      id: "cert_shop",
      workspace_id: ws,
      domains: ["acmeshop.com", "www.acmeshop.com"],
      source: "acme",
      cert_pem: pem("acmeshop.com"),
      issuer: "Let’s Encrypt E6",
      not_before: ago(day * 81),
      not_after: ahead(day * 9),
      status: "active",
      auto_renew: true,
    },
    {
      id: "cert_internal",
      workspace_id: ws,
      domains: ["*.internal.acme.dev"],
      source: "upload",
      cert_pem: pem("internal.acme.dev"),
      issuer: "Acme Internal CA G2",
      not_before: ago(day * 120),
      not_after: ahead(day * 245),
      status: "active",
      auto_renew: false,
    },
    {
      id: "cert_status",
      workspace_id: ws,
      domains: ["acme-status.io"],
      source: "acme",
      issuer: "",
      not_before: "0001-01-01T00:00:00Z",
      not_after: "0001-01-01T00:00:00Z",
      status: "failed",
      last_error:
        "acme: DNS problem: NXDOMAIN looking up A for acme-status.io - check that a DNS record exists for this domain",
      auto_renew: true,
    },
  ];

  /* -------------------------------------------------------------------------- */
  /* Backups                                                                     */

  const destinations: BackupDestination[] = [
    {
      id: "dst_b2",
      workspace_id: ws,
      name: "Backblaze B2",
      kind: "s3",
      config: {
        path: "",
        endpoint: "https://s3.us-west-004.backblazeb2.com",
        region: "us-west-004",
        bucket: "acme-backups",
        prefix: "startship",
      },
      has_credentials: true,
      enabled: true,
      verified_at: ago(60 * 3),
      last_error: "",
      created_at: ago(day * 85),
      off_host: true,
      backups: 46,
    },
    {
      id: "dst_local",
      workspace_id: ws,
      name: "Local disk",
      kind: "local",
      config: { path: "/var/lib/startship/backups" },
      has_credentials: false,
      enabled: true,
      verified_at: ago(day),
      last_error: "",
      created_at: ago(day * 88),
      off_host: false,
      backups: 12,
    },
  ];
  function target(
    s: Service,
    schedule: string,
    last: number | null,
    state: string,
    destination = "dst_b2",
  ): BackupTarget {
    return {
      id: `bt_${s.name}`,
      workspace_id: ws,
      kind: "managed_service",
      resource_id: s.id,
      adapter: s.engine === "postgresql" ? "postgres-dump" : "volume-archive",
      name: s.name,
      engine: s.engine,
      version: s.version,
      available: true,
      policy: schedule
        ? {
            id: `bp_${s.name}`,
            target_id: `bt_${s.name}`,
            destination_id: destination,
            enabled: true,
            schedule,
            timezone: "UTC",
            description: "",
            next_due: ahead(schedule === "0 * * * *" ? 30 : 60 * 11 + 30),
            keep_count: 14,
            keep_days: 30,
            before_deploy: s.engine === "postgresql" ? "required" : "off",
            consistency: "paused",
            verify_mode: s.engine === "postgresql" ? "full" : "size",
          }
        : null,
      last_success: last === null ? null : ago(last),
      last_state: state,
    };
  }
  const [pg, redis, search, queue] = services;
  const targets: BackupTarget[] = [
    target(pg, "0 * * * *", 30, "completed"),
    target(redis, "0 3 * * *", 60 * 12 + 30, "completed", "dst_local"),
    target(search, "0 3 * * 0", day * 2, "failed"),
    target(queue, "", null, ""),
  ];
  function run(
    n: number,
    s: Service,
    minutes: number,
    extra: Partial<BackupRun> = {},
  ): BackupRun {
    const destination = extra.destination_id ?? "dst_b2";
    const size = s.engine === "postgresql" ? 812 * MB + n * 3 * MB : 38 * MB;
    const digest = `sha256:${(0x9a3f1c2d + n * 7919).toString(16)}e4b07d61c58a2f93be0d47a1`;
    const state = extra.state ?? "completed";
    return {
      id: `bkp_${String(n).padStart(3, "0")}`,
      workspace_id: ws,
      destination_id: destination,
      destination_name:
        destination === "dst_b2" ? "Backblaze B2" : "Local disk",
      destination_kind: destination === "dst_b2" ? "s3" : "local",
      target_id: `bt_${s.name}`,
      policy_id: `bp_${s.name}`,
      target: {
        kind: "managed_service",
        resource_id: s.id,
        name: s.name,
        engine: s.engine,
        engine_version: s.version,
      },
      adapter: s.engine === "postgresql" ? "postgres-dump" : "volume-archive",
      consistency: "paused",
      verify_mode: s.engine === "postgresql" ? "full" : "size",
      trigger: "schedule",
      state,
      object_key: `startship/${ws}/${s.name}/${ago(minutes).slice(0, 19)}.tar.zst`,
      manifest: null,
      digest: state === "completed" ? digest : "",
      size_bytes: state === "completed" ? size : 0,
      pinned: false,
      created_at: ago(minutes),
      verified_at: state === "completed" ? ago(minutes - 2) : null,
      finished_at: state === "completed" ? ago(minutes - 3) : null,
      retry_at: null,
      attempt: 1,
      error: "",
      error_code: "",
      actor: "scheduler",
      stale: false,
      ...extra,
    };
  }
  const runs: BackupRun[] = [
    run(48, pg, 2, { state: "uploading", finished_at: null }),
    run(47, pg, 32),
    run(46, pg, 92),
    run(45, pg, 152),
    run(44, pg, 60 * 4 + 32, { trigger: "deploy", actor: "alan" }),
    run(43, redis, 60 * 12 + 32, { destination_id: "dst_local" }),
    run(42, search, day * 2 + 30, {
      state: "failed",
      error:
        "upload to acme-backups: RequestTimeout: your socket connection was not read from or written to within the timeout period",
      error_code: "destination_timeout",
      attempt: 3,
      finished_at: ago(day * 2 + 10),
    }),
    run(41, pg, day + 32, { pinned: true, trigger: "manual", actor: "maya" }),
    run(40, search, day * 9 + 30),
    run(39, redis, day + 60 * 12 + 32, { destination_id: "dst_local" }),
  ];
  const restores: RestoreRun[] = [
    {
      id: "rst_02",
      workspace_id: ws,
      backup_id: "bkp_043",
      target_id: "bt_cache",
      target: {
        service_id: "svc_redis",
        service_name: "cache",
        engine: "redis",
        version: "7.4",
        was_running: true,
      },
      scratch_volume_id: "vol_cache_restore",
      old_volume_id: "vol_cache_prev",
      state: "completed",
      attempt: 1,
      actor: "maya",
      error: "",
      error_code: "",
      created_at: ago(60 * 3),
      finished_at: ago(60 * 3 - 4),
      confirmed_at: null,
      awaiting_confirmation: true,
    },
    {
      id: "rst_01",
      workspace_id: ws,
      backup_id: "bkp_040",
      target_id: "bt_search",
      target: {
        service_id: "svc_search",
        service_name: "search",
        engine: "meilisearch",
        version: "v1.35.0",
        was_running: true,
      },
      scratch_volume_id: "vol_search_restore",
      old_volume_id: "vol_search_prev",
      state: "completed",
      attempt: 1,
      actor: "alan",
      error: "",
      error_code: "",
      created_at: ago(day * 8),
      finished_at: ago(day * 8 - 6),
      confirmed_at: ago(day * 8 - 20),
      awaiting_confirmation: false,
    },
  ];
  const backups: Backups = { destinations, targets, runs, next: "" };

  /* -------------------------------------------------------------------------- */
  /* Env groups                                                                  */

  const envGroups: EnvGroupDetail[] = [
    {
      id: "eg_shared",
      name: "shared-runtime",
      keys: [
        "LOG_LEVEL",
        "NODE_ENV",
        "OTEL_EXPORTER_OTLP_ENDPOINT",
        "SENTRY_DSN",
        "TZ",
      ],
      affected: [
        {
          project_id: ids.project,
          project: "storefront",
          environment_id: ids.production,
          environment: "Production",
        },
        {
          project_id: ids.project,
          project: "storefront",
          environment_id: ids.staging,
          environment: "Staging",
        },
        {
          project_id: "prj_api",
          project: "api",
          environment_id: "env_api_production",
          environment: "Production",
        },
      ],
    },
    {
      id: "eg_stripe",
      name: "stripe-live",
      keys: [
        "STRIPE_PUBLISHABLE_KEY",
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
      ],
      affected: [
        {
          project_id: ids.project,
          project: "storefront",
          environment_id: ids.production,
          environment: "Production",
        },
        {
          project_id: "prj_api",
          project: "api",
          environment_id: "env_api_production",
          environment: "Production",
        },
      ],
    },
    {
      id: "eg_stripe_test",
      name: "stripe-test",
      keys: ["STRIPE_PUBLISHABLE_KEY", "STRIPE_SECRET_KEY"],
      affected: [
        {
          project_id: ids.project,
          project: "storefront",
          environment_id: ids.staging,
          environment: "Staging",
        },
      ],
    },
    {
      id: "eg_mail",
      name: "transactional-mail",
      keys: [
        "SMTP_HOST",
        "SMTP_PASSWORD",
        "SMTP_PORT",
        "SMTP_USER",
        "MAIL_FROM",
      ],
      affected: [],
    },
  ];

  /* -------------------------------------------------------------------------- */
  /* Firewall                                                                    */

  const firewallCatalog: Catalog = {
    geoip: true,
    fields: [
      { id: "ip", ops: ["in_cidr", "in_list"] },
      { id: "country", ops: ["eq", "in"] },
      ...[
        "host",
        "path",
        "method",
        "query",
        "header.<name>",
        "user_agent",
        "ua_class",
        "device",
        "scheme",
      ].map((id) => ({
        id,
        ops: ["eq", "in", "contains", "prefix", "suffix", "matches", "exists"],
        values:
          id === "ua_class"
            ? [
                "browser",
                "crawler",
                "bot",
                "cli",
                "library",
                "unknown",
                "empty",
              ]
            : id === "device"
              ? ["desktop", "mobile", "tablet", "bot", "unknown"]
              : id === "scheme"
                ? ["http", "https"]
                : undefined,
      })),
    ],
    actions: ["block", "allow", "log", "rate_limit", "ban"],
    managed_rules: [
      ["sqli", "SQL injection", "Conservative SQL injection signatures"],
      ["xss", "Cross-site scripting", "Script tags, handlers and script URLs"],
      [
        "path_traversal",
        "Path traversal",
        "Parent directory traversal and null bytes",
      ],
      [
        "scanner_paths",
        "Scanner paths",
        "Sensitive files and common scanner targets",
      ],
      ["crawlers", "Crawlers", "Known search and AI crawlers"],
      [
        "bad_bots",
        "Bad bots",
        "Command-line clients, libraries and attack tools",
      ],
      [
        "unknown_user_agents",
        "Unknown user agents",
        "Empty or unrecognized user agents",
      ],
    ].map(([id, name, description], i) => ({
      id,
      name,
      description,
      default_action: "block" as const,
      default_enabled: i < 4,
    })),
  };
  const firewallPolicy: Policy = {
    mode: "enforce",
    managed: {
      sqli: { enabled: true, action: "block" },
      xss: { enabled: true, action: "block" },
      path_traversal: { enabled: true, action: "block" },
      scanner_paths: { enabled: true, action: "ban" },
      crawlers: { enabled: true, action: "log" },
      bad_bots: { enabled: true, action: "block" },
      unknown_user_agents: { enabled: false, action: "block" },
    },
    limits: {
      max_body_bytes: 10 * MB,
      max_url_bytes: 8192,
      max_header_bytes: 32768,
      concurrent_per_ip: 64,
      rate: {
        requests: 600,
        window_seconds: 60,
        action: "ban",
        ban_seconds: 900,
      },
    },
    rules: [
      {
        id: "rule_office",
        name: "Allow office network",
        enabled: true,
        match: "any",
        conditions: [{ field: "ip", op: "in_list", value: "lst_office" }],
        action: "allow",
      },
      {
        id: "rule_admin",
        name: "Lock down /admin",
        enabled: true,
        match: "all",
        conditions: [
          { field: "path", op: "prefix", value: "/admin" },
          { field: "ip", op: "in_list", value: "lst_office", negate: true },
        ],
        action: "block",
      },
      {
        id: "rule_login",
        name: "Throttle login attempts",
        enabled: true,
        match: "all",
        conditions: [
          { field: "path", op: "eq", value: "/api/auth/login" },
          { field: "method", op: "eq", value: "POST" },
        ],
        action: "rate_limit",
        rate: { requests: 10, window_seconds: 60, by: "ip" },
      },
      {
        id: "rule_wp",
        name: "Ban WordPress probes",
        enabled: true,
        match: "any",
        conditions: [
          {
            field: "path",
            op: "in",
            value: ["/wp-login.php", "/xmlrpc.php", "/wp-admin"],
          },
        ],
        action: "ban",
        ban_seconds: 86400,
      },
      {
        id: "rule_geo",
        name: "Log traffic from sanctioned regions",
        enabled: false,
        match: "any",
        conditions: [{ field: "country", op: "in", value: ["KP", "IR", "SY"] }],
        action: "log",
      },
    ],
    updated: ago(60 * 6),
    updated_by: "maya",
  };
  const lists: IPList[] = [
    {
      id: "lst_office",
      name: "Office & VPN",
      kind: "allow",
      entries: [
        {
          value: "203.0.113.0/26",
          note: "Berlin office",
          created_by: "alan",
        },
        {
          value: "198.51.100.14",
          note: "WireGuard egress",
          created_by: "maya",
        },
      ],
    },
    {
      id: "lst_abuse",
      name: "Abusive clients",
      kind: "block",
      entries: [
        {
          value: "185.220.101.0/24",
          note: "Credential stuffing, Nov 28",
          created_by: "maya",
        },
        {
          value: "45.155.205.233",
          expires_at: ahead(day * 6),
          note: "Scraping product catalog",
          created_by: "alan",
        },
        {
          value: "103.152.118.9",
          expires_at: ahead(60 * 20),
          note: "Auto-ban: Ban WordPress probes",
          created_by: "firewall",
        },
      ],
    },
  ];
  const fwSamples: [string, string, string, string, string, string][] = [
    ["103.152.118.9", "ID", "GET", "/wp-login.php", "rule_wp", "ban"],
    ["45.155.205.233", "NL", "GET", "/products?page=412", "bad_bots", "block"],
    ["66.249.66.1", "US", "GET", "/products/aurora-lamp", "crawlers", "log"],
    ["91.240.118.172", "RU", "GET", "/.env", "scanner_paths", "ban"],
    [
      "185.220.101.42",
      "DE",
      "POST",
      "/api/auth/login",
      "rule_login",
      "rate_limit",
    ],
    ["198.18.0.77", "BR", "GET", "/search?q=1'%20OR%201=1--", "sqli", "block"],
    ["20.171.207.3", "US", "GET", "/blog/winter-sale", "crawlers", "log"],
    ["154.47.24.80", "SG", "GET", "/admin/orders", "rule_admin", "block"],
    [
      "5.188.62.214",
      "RU",
      "GET",
      "/../../etc/passwd",
      "path_traversal",
      "block",
    ],
    [
      "192.0.2.188",
      "FR",
      "GET",
      "/search?q=<script>alert(1)</script>",
      "xss",
      "block",
    ],
  ];
  const ruleNames: Record<string, string> = {
    rule_wp: "Ban WordPress probes",
    rule_login: "Throttle login attempts",
    rule_admin: "Lock down /admin",
    ...Object.fromEntries(
      firewallCatalog.managed_rules.map((rule) => [rule.id, rule.name]),
    ),
  };
  const fwEvents: FirewallEvent[] = Array.from({ length: 24 }, (_, i) => {
    const [ip, country, method, path, rule, action] =
      fwSamples[(i * 7) % fwSamples.length];
    const host = i % 3 === 2 ? "api.acme.dev" : "storefront.acme.dev";
    return {
      time: new Date(NOW - (i * 137 + 20) * 1000).toISOString(),
      workspace_id: ws,
      project_id: host.startsWith("api") ? "prj_api" : ids.project,
      route_host: host,
      ip,
      country,
      method,
      host,
      path,
      ua:
        rule === "crawlers"
          ? "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"
          : rule === "bad_bots"
            ? "python-requests/2.32.3"
            : "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      ua_class:
        rule === "crawlers"
          ? "crawler"
          : rule === "bad_bots"
            ? "library"
            : "browser",
      rule_id: rule,
      rule_name: ruleNames[rule] ?? rule,
      action: action as FirewallEvent["action"],
      status: action === "log" ? 200 : action === "rate_limit" ? 429 : 403,
      monitored: false,
    };
  });
  const fwMinutes = Array.from({ length: 60 }, (_, i) => {
    const total = Math.round(
      1400 + 420 * Math.sin(i / 6) + 180 * Math.cos(i / 2.3) + i * 9,
    );
    const blocked = Math.round(
      22 + 14 * Math.abs(Math.sin(i / 3.1)) + (i % 17 === 5 ? 160 : 0),
    );
    return {
      at: Math.floor((NOW - (59 - i) * 60_000) / 1000),
      total,
      blocked,
      by_action: {
        block: Math.round(blocked * 0.55),
        ban: Math.round(blocked * 0.2),
        rate_limit:
          blocked - Math.round(blocked * 0.55) - Math.round(blocked * 0.2),
        log: Math.round(total * 0.03),
      },
    };
  });
  const fwStats: Stats = {
    total: fwMinutes.reduce((sum, m) => sum + m.total, 0),
    blocked: fwMinutes.reduce((sum, m) => sum + m.blocked, 0),
    by_action: fwMinutes.reduce<Record<string, number>>((acc, m) => {
      for (const [k, v] of Object.entries(m.by_action))
        acc[k] = (acc[k] ?? 0) + v;
      return acc;
    }, {}),
    minutes: fwMinutes,
    top_rules: [
      { value: "scanner_paths", count: 812 },
      { value: "rule_wp", count: 486 },
      { value: "bad_bots", count: 311 },
      { value: "rule_login", count: 142 },
      { value: "sqli", count: 37 },
    ],
    top_ips: [
      { value: "103.152.118.9", count: 402 },
      { value: "45.155.205.233", count: 298 },
      { value: "91.240.118.172", count: 177 },
      { value: "185.220.101.42", count: 121 },
      { value: "5.188.62.214", count: 64 },
    ],
    top_countries: [
      { value: "RU", count: 611 },
      { value: "ID", count: 402 },
      { value: "NL", count: 298 },
      { value: "DE", count: 160 },
      { value: "US", count: 92 },
    ],
  };
  const firewall: FirewallSnapshot = {
    policy: firewallPolicy,
    lists,
    events: fwEvents,
    stats: fwStats,
    can_manage: true,
  };

  /* -------------------------------------------------------------------------- */
  /* GitHub integrations                                                         */

  const integrationList: GitHubIntegration[] = [
    {
      id: "ghi_acme",
      workspace_id: ws,
      installation_id: 51849302,
      account_id: 98123004,
      account_login: "acme",
      account_type: "Organization",
      account_url: "https://github.com/acme",
      status: "active",
      verified_at: unix(12),
      connected_at: unix(day * 88),
      connected_actor: "alan",
      repository_selection: "selected",
      repositories: 9,
      unavailable_repositories: 1,
      projects: 3,
      manage_url:
        "https://github.com/organizations/acme/settings/installations/51849302",
    },
    {
      id: "ghi_labs",
      workspace_id: ws,
      installation_id: 52201977,
      account_id: 99310457,
      account_login: "acme-labs",
      account_type: "Organization",
      account_url: "https://github.com/acme-labs",
      status: "suspended",
      verified_at: unix(day * 2),
      connected_at: unix(day * 45),
      connected_actor: "maya",
      repository_selection: "all",
      repositories: 4,
      unavailable_repositories: 0,
      projects: 0,
      manage_url:
        "https://github.com/organizations/acme-labs/settings/installations/52201977",
      remediation:
        "An organization owner suspended the Startship app on GitHub. Unsuspend it there to resume deployments.",
    },
  ];
  const integrations: GitHubIntegrations = {
    integrations: integrationList,
    can_manage: true,
    configured: true,
    app_slug: "startship-acme",
    avatar_integration_id: "ghi_acme",
  };
  const repo = (
    integration: string,
    repository_id: number,
    full_name: string,
    extra: Partial<GitHubRepository> = {},
  ): GitHubRepository => ({
    integration_id: integration,
    repository_id,
    full_name,
    default_branch: "main",
    private: true,
    available: true,
    verified_at: unix(12),
    ...extra,
  });
  const repositories: Record<string, GitHubRepository[]> = {
    ghi_acme: [
      repo("ghi_acme", 701001, "acme/storefront"),
      repo("ghi_acme", 701002, "acme/api"),
      repo("ghi_acme", 701003, "acme/docs", { private: false }),
      repo("ghi_acme", 701004, "acme/cli", { private: false }),
      repo("ghi_acme", 701005, "acme/sdk-js", { private: false }),
      repo("ghi_acme", 701006, "acme/design-tokens"),
      repo("ghi_acme", 701007, "acme/infra"),
      repo("ghi_acme", 701008, "acme/workspace-config"),
      repo("ghi_acme", 701009, "acme/legacy-admin", {
        available: false,
        default_branch: "master",
      }),
    ],
    ghi_labs: [
      repo("ghi_labs", 802001, "acme-labs/recommendations"),
      repo("ghi_labs", 802002, "acme-labs/pricing-experiments"),
      repo("ghi_labs", 802003, "acme-labs/notebooks"),
      repo("ghi_labs", 802004, "acme-labs/ml-serving"),
    ],
  };

  /* -------------------------------------------------------------------------- */
  /* People, roles and permissions                                               */

  /** Mirrors internal/server/rbac.go `permissionCatalog`. */
  const permissionCatalog: Permission[] = (
    [
      [
        "firewall.view",
        "View firewall",
        "Read workspace firewall policies, lists, events and statistics.",
        "Workspace",
        "workspace",
      ],
      [
        "firewall.manage",
        "Manage firewall",
        "Change workspace firewall policies, rules, lists and bans.",
        "Workspace",
        "workspace",
      ],
      [
        "network.firewall",
        "Manage network firewall",
        "Manage host-wide network firewall rules.",
        "Platform",
        "platform",
      ],
      [
        "backups.view",
        "View backups",
        "See backup destinations, policies, the backup catalog and restores.",
        "Backups",
        "workspace",
      ],
      [
        "backup_destinations.manage",
        "Manage backup destinations",
        "Add, test, edit and remove where backups are stored, including their credentials.",
        "Backups",
        "workspace",
      ],
      [
        "backups.manage",
        "Manage backups",
        "Set backup policies, start, verify, pin, import and delete backups.",
        "Backups",
        "workspace",
      ],
      [
        "backups.restore",
        "Restore backups",
        "Replace a service's data with a backup. Also needs Manage services.",
        "Backups",
        "workspace",
      ],
      [
        "backups.download",
        "Download backups",
        "Download backup bundles, which contain the backed-up data.",
        "Backups",
        "workspace",
      ],
      [
        "services.manage",
        "Manage services",
        "Deploy services from the catalog, manage volumes and their credentials.",
        "Workspace",
        "workspace",
      ],
      [
        "services.metrics.view",
        "View service metrics",
        "Read resource utilization history for workspace services.",
        "Workspace",
        "workspace",
      ],
      [
        "observability.manage",
        "Manage observability",
        "Set retention for metrics and logs in this workspace.",
        "Workspace",
        "workspace",
      ],
      [
        "nodes.view",
        "View nodes",
        "Read host resource history and agent inventory.",
        "Platform",
        "platform",
      ],
      [
        "nodes.manage",
        "Manage nodes",
        "Enroll, drain and revoke execution agents.",
        "Platform",
        "platform",
      ],
      [
        "nodes.upgrade",
        "Upgrade nodes",
        "Approve upgrades for execution agents.",
        "Platform",
        "platform",
      ],
      [
        "placement.manage",
        "Manage workload placement",
        "Choose authorized execution nodes for workspace targets.",
        "Workspace",
        "workspace",
      ],
      [
        "system.observability.manage",
        "Manage system observability",
        "Set platform retention caps and manage metrics export.",
        "Platform",
        "platform",
      ],
      [
        "networks.manage",
        "Manage networks",
        "Create workspace networks and choose which projects, apps and services join them.",
        "Workspace",
        "workspace",
      ],
      [
        "apps.manage",
        "Manage apps",
        "Install and operate isolated recipe apps and manage their configuration and domains.",
        "Workspace",
        "workspace",
      ],
      [
        "workspaces.create",
        "Create workspaces",
        "Create new workspaces and administer them.",
        "Platform",
        "platform",
      ],
      [
        "users.manage",
        "Manage users",
        "Create users, reset passwords, delete accounts and assign platform roles.",
        "Platform",
        "platform",
      ],
      [
        "roles.manage",
        "Manage roles",
        "Create, edit and delete custom roles. Platform permissions stay reserved to Platform Admins.",
        "Platform",
        "platform",
      ],
      [
        "audit.view",
        "View audit log",
        "Read every change to users, roles, members and overrides.",
        "Platform",
        "platform",
      ],
      [
        "workspace.manage",
        "Manage workspace",
        "Rename and delete the workspace.",
        "Workspace",
        "workspace",
      ],
      [
        "integrations.view",
        "View integrations",
        "See workspace GitHub integrations, their status and repository access.",
        "Workspace",
        "workspace",
      ],
      [
        "integrations.manage",
        "Manage integrations",
        "Connect, refresh and disconnect workspace GitHub integrations.",
        "Workspace",
        "workspace",
      ],
      [
        "workspace.domains",
        "Manage domains",
        "Add and remove the domains projects in the workspace may route.",
        "Workspace",
        "workspace",
      ],
      [
        "projects.create",
        "Create projects",
        "Add projects to the workspace.",
        "Workspace",
        "workspace",
      ],
      [
        "members.manage",
        "Manage members",
        "Add members, assign roles and edit permission overrides.",
        "Workspace",
        "project",
      ],
      [
        "project.view",
        "View projects",
        "See projects, containers, releases and domains.",
        "Projects",
        "project",
      ],
      [
        "containers.exec",
        "Open container terminals",
        "Run commands in project, App and Service containers with the container's configured user and access.",
        "Projects",
        "project",
      ],
      [
        "files.read",
        "Read files",
        "Browse and download files from managed volumes and containers.",
        "Files",
        "project",
      ],
      [
        "files.write",
        "Write files",
        "Upload, edit, move, remove and archive files in managed volumes and containers.",
        "Files",
        "project",
      ],
      [
        "logs.view",
        "View logs",
        "Read build output and runtime logs.",
        "Projects",
        "project",
      ],
      [
        "activity.view",
        "View activity",
        "Read workspace-wide or project-specific action history at the granted scope.",
        "Workspace",
        "project",
      ],
      [
        "traffic.view",
        "View traffic",
        "See HTTP traffic, analytics and resource usage.",
        "Projects",
        "project",
      ],
      [
        "deploy",
        "Deploy",
        "Deploy new releases and redeploy earlier ones.",
        "Projects",
        "project",
      ],
      [
        "project.settings",
        "Edit settings",
        "Change build settings, root directory, port and tests.",
        "Projects",
        "project",
      ],
      [
        "project.environment",
        "Manage environment",
        "View and edit environment variables and secrets.",
        "Projects",
        "project",
      ],
      [
        "environments.manage",
        "Manage deployment targets",
        "Create environments and change their branch, limits and deploy policy.",
        "Projects",
        "project",
      ],
      [
        "environment.promote",
        "Promote to Production",
        "Deploy a sealed artifact from another environment to Production.",
        "Projects",
        "project",
      ],
      [
        "deployment_hooks.manage",
        "Manage deployment hooks",
        "Configure executable lifecycle hooks for this project.",
        "Projects",
        "project",
      ],
      [
        "deployment_hooks.retry",
        "Override deployment hooks",
        "Retry an idempotent hook or resolve an indeterminate run.",
        "Projects",
        "project",
      ],
      [
        "environment.access.manage",
        "Manage environment restrictions",
        "Restrict existing project access for an environment.",
        "Projects",
        "project",
      ],
      [
        "environment.secrets.manage",
        "Manage environment secrets",
        "Add, rotate or revoke write-only runtime secrets.",
        "Projects",
        "project",
      ],
      [
        "project.source",
        "Manage source",
        "Change repository, branch, access token and webhook secret.",
        "Projects",
        "project",
      ],
      [
        "domains.manage",
        "Manage domains",
        "Connect and disconnect domain routes.",
        "Projects",
        "project",
      ],
      [
        "project.delete",
        "Delete projects",
        "Remove projects and their containers.",
        "Projects",
        "project",
      ],
    ] as const
  ).map(([key, label, description, group, scope]) => ({
    key,
    label,
    description,
    group,
    scope,
  }));
  const roleIcons = [
    "crown",
    "shield",
    "wrench",
    "eye",
    "user",
    "star",
    "bolt",
    "rocket",
    "code",
    "key",
    "flag",
    "heart",
    "globe",
    "terminal",
  ];
  const projectPermissions = [
    "project.view",
    "logs.view",
    "traffic.view",
    "deploy",
    "project.settings",
    "project.environment",
    "environments.manage",
    "environment.promote",
    "environment.secrets.manage",
    "project.source",
    "domains.manage",
  ];

  /** Built-in roles from internal/server/rbac.go plus two custom ones. */
  const roles: Role[] = [
    {
      id: "platform-admin",
      name: "Platform Admin",
      color: "#f5a524",
      icon: "crown",
      permissions: permissionCatalog.map((p) => p.key),
      builtin: true,
      fixed: true,
      members: 1,
    },
    {
      id: "administrator",
      name: "Administrator",
      color: "#e5484d",
      icon: "shield",
      permissions: [
        "activity.view",
        "firewall.view",
        "firewall.manage",
        "services.manage",
        "backups.view",
        "backup_destinations.manage",
        "backups.manage",
        "backups.restore",
        "backups.download",
        "services.metrics.view",
        "observability.manage",
        "networks.manage",
        "apps.manage",
        "workspace.manage",
        "workspace.domains",
        "integrations.view",
        "integrations.manage",
        "projects.create",
        "members.manage",
        "project.delete",
        "files.read",
        "files.write",
        "containers.exec",
        "environment.access.manage",
        "deployment_hooks.manage",
        "deployment_hooks.retry",
        ...projectPermissions,
      ],
      builtin: true,
      members: 2,
    },
    {
      id: "contributor",
      name: "Contributor",
      color: "#3e63dd",
      icon: "wrench",
      permissions: [
        "firewall.view",
        "integrations.view",
        "services.manage",
        "backups.view",
        "backups.manage",
        "services.metrics.view",
        "networks.manage",
        "projects.create",
        ...projectPermissions,
      ],
      builtin: true,
      members: 3,
    },
    {
      id: "member",
      name: "Member",
      color: "#30a46c",
      icon: "eye",
      permissions: ["project.view", "logs.view", "traffic.view"],
      builtin: true,
      members: 2,
    },
    {
      id: "guest",
      name: "Guest",
      color: "#8b8d98",
      icon: "user",
      permissions: [],
      builtin: true,
      members: 1,
    },
    {
      id: "role_release",
      name: "Release manager",
      color: "#8e4ec6",
      icon: "rocket",
      permissions: [
        "project.view",
        "logs.view",
        "traffic.view",
        "deploy",
        "environment.promote",
        "deployment_hooks.retry",
        "activity.view",
      ],
      builtin: false,
      members: 1,
    },
    {
      id: "role_oncall",
      name: "On-call",
      color: "#12a594",
      icon: "bolt",
      permissions: [
        "project.view",
        "logs.view",
        "traffic.view",
        "containers.exec",
        "services.metrics.view",
        "firewall.view",
        "firewall.manage",
        "backups.view",
      ],
      builtin: false,
      members: 2,
    },
  ];

  const users: User[] = [
    {
      id: ids.user,
      username: "alan",
      display_name: "Alan",
      email: "alan@acme.dev",
      platform_admin: true,
      platform_roles: ["platform-admin"],
    },
    {
      id: "usr_maya",
      username: "maya",
      display_name: "Maya Okafor",
      email: "maya@acme.dev",
      platform_roles: [],
    },
    {
      id: "usr_jonas",
      username: "jonas",
      display_name: "Jonas Berg",
      email: "jonas@acme.dev",
      platform_roles: [],
    },
    {
      id: "usr_priya",
      username: "priya",
      display_name: "Priya Raman",
      email: "priya@acme.dev",
      platform_roles: [],
    },
    {
      id: "usr_lee",
      username: "lee",
      display_name: "Lee Chen",
      email: "lee@acme.dev",
      platform_roles: [],
    },
    {
      id: "usr_sofia",
      username: "sofia",
      display_name: "Sofía Martín",
      email: "sofia@acme.dev",
      platform_roles: [],
    },
    {
      id: "usr_tom",
      username: "tom.contractor",
      display_name: "Tom Hale",
      email: "tom@hale.studio",
      platform_roles: [],
    },
    {
      id: "usr_ci",
      username: "ci-bot",
      display_name: "CI bot",
      email: "ci@acme.dev",
      platform_roles: [],
      must_change_password: false,
    },
  ];

  let assignmentId = 0;
  const assign = (
    user: string,
    role: string,
    scope: "workspace" | "project" = "workspace",
    scopeId: string = ws,
    projectName?: string,
  ) => ({
    id: `asg_${String(++assignmentId).padStart(2, "0")}`,
    user_id: user,
    role_id: role,
    scope,
    scope_id: scopeId,
    project_name: projectName,
  });
  const members: Member[] = [
    {
      user_id: ids.user,
      username: "alan",
      roles: [assign(ids.user, "administrator")],
    },
    {
      user_id: "usr_maya",
      username: "maya",
      roles: [
        assign("usr_maya", "administrator"),
        assign("usr_maya", "role_oncall"),
      ],
    },
    {
      user_id: "usr_jonas",
      username: "jonas",
      roles: [
        assign("usr_jonas", "contributor"),
        assign("usr_jonas", "role_oncall"),
      ],
    },
    {
      user_id: "usr_priya",
      username: "priya",
      roles: [
        assign("usr_priya", "contributor"),
        assign("usr_priya", "role_release"),
      ],
    },
    {
      user_id: "usr_lee",
      username: "lee",
      roles: [assign("usr_lee", "contributor")],
    },
    {
      user_id: "usr_sofia",
      username: "sofia",
      roles: [
        assign("usr_sofia", "member"),
        assign("usr_sofia", "contributor", "project", "prj_docs", "docs"),
      ],
    },
    {
      user_id: "usr_tom",
      username: "tom.contractor",
      roles: [
        assign("usr_tom", "guest"),
        assign("usr_tom", "member", "project", ids.project, "storefront"),
      ],
    },
    {
      user_id: "usr_ci",
      username: "ci-bot",
      roles: [assign("usr_ci", "member")],
    },
  ];
  const overrides: Override[] = [
    {
      scope: "workspace",
      scope_id: ws,
      subject_type: "role",
      subject_id: "contributor",
      allow: ["activity.view"],
      deny: ["project.delete"],
    },
    {
      scope: "workspace",
      scope_id: ws,
      subject_type: "user",
      subject_id: "usr_lee",
      allow: ["containers.exec"],
      deny: [],
    },
  ];
  const audit: AuditEntry[] = [
    ["maya", "override.update", "Contributor · Acme", 60 * 2],
    ["alan", "member.add", "tom.contractor → Member · storefront", 60 * 26],
    ["alan", "role.create", "On-call", day * 3],
    ["maya", "member.role", "jonas → On-call", day * 3 + 40],
    ["alan", "role.update", "Release manager", day * 6],
    ["alan", "member.add", "sofia → Member", day * 9],
    ["alan", "member.add", "priya → Contributor", day * 21],
    ["alan", "workspace.update", "Acme", day * 40],
  ].map(([actor, action, target, minutes], i) => ({
    id: `aud_${i + 1}`,
    at: ago(minutes as number),
    actor: actor as string,
    action: action as string,
    target: target as string,
    scope: "workspace:Acme",
  }));

  /* -------------------------------------------------------------------------- */
  /* Activity, settings, build bot                                               */

  const activity: ActivityEntry[] = (
    [
      ["alan", "project.deploy", "storefront · Production", "project", 12],
      ["ci-bot", "project.deploy", "api · Production", "project", 48],
      [
        "maya",
        "firewall.rule.update",
        "Throttle login attempts",
        "workspace",
        60 * 6,
      ],
      [
        "maya",
        "backup.restore",
        "cache from Dec 13, 02:58",
        "workspace",
        60 * 3,
      ],
      ["jonas", "service.update", "main-db", "workspace", 60 * 9],
      ["alan", "certificate.create", "acme-status.io", "workspace", 60 * 20],
      [
        "priya",
        "environment.promote",
        "storefront · Staging → Production",
        "project",
        60 * 23,
      ],
      ["alan", "member.create", "tom.contractor", "workspace", 60 * 26],
      ["maya", "app.create", "analytics (Plausible)", "workspace", day * 13],
      [
        "lee",
        "network.member.create",
        "monitoring ← api",
        "workspace",
        day * 2,
      ],
      ["alan", "domain.create", "acme-status.io", "workspace", day * 2 + 30],
      ["jonas", "env_group.update", "stripe-live", "workspace", day * 3],
      ["alan", "service.create", "events (ClickHouse)", "workspace", day * 14],
      ["sofia", "project.redeploy", "docs · Production", "project", day * 4],
      ["maya", "integration.refresh", "acme", "workspace", day * 5],
    ] as const
  ).map(([actor, action, target, scope, minutes], i) => ({
    id: 9400 - i,
    at: ago(minutes),
    actor,
    actor_id: users.find((u) => u.username === actor)?.id ?? "",
    action,
    target,
    scope,
    scope_id: scope === "workspace" ? ws : ids.project,
    source: actor === "ci-bot" ? "token" : "session",
  }));

  const buildBots: BuildBotProject[] = [
    {
      id: "bb_cli",
      name: "cli",
      git_url: "https://github.com/acme/cli.git",
      github: {
        integration_id: "ghi_acme",
        repository_id: 701004,
        repository: "acme/cli",
      },
      branch: "main",
      build_bot: {
        trigger: "tags",
        source: "tasks",
        tasks: [
          {
            name: "Test",
            runner: "ubuntu-24.04",
            image: "golang:1.24",
            steps: ["go vet ./...", "go test ./..."],
          },
          {
            name: "Build",
            runner: "ubuntu-24.04",
            image: "golang:1.24",
            steps: [
              "GOOS=linux GOARCH=amd64 go build -o dist/acme-linux-amd64 ./cmd/acme",
              "GOOS=darwin GOARCH=arm64 go build -o dist/acme-darwin-arm64 ./cmd/acme",
              "GOOS=windows GOARCH=amd64 go build -o dist/acme-windows-amd64.exe ./cmd/acme",
            ],
            env: { CGO_ENABLED: "0" },
            artifacts: ["dist/*"],
          },
        ],
        version: "tag",
        public: true,
        sha256_summary: true,
        md5_summary: false,
        preserve_paths: false,
        github_release: true,
        github_status: true,
      },
    },
    {
      id: "bb_sdk",
      name: "sdk-js",
      git_url: "https://github.com/acme/sdk-js.git",
      github: {
        integration_id: "ghi_acme",
        repository_id: 701005,
        repository: "acme/sdk-js",
      },
      branch: "main",
      build_bot: {
        trigger: "push",
        source: "tasks",
        tasks: [
          {
            name: "Build",
            runner: "ubuntu-24.04",
            image: "node:22-alpine",
            steps: ["npm ci", "npm test", "npm run build", "npm pack"],
            artifacts: ["acme-sdk-*.tgz"],
          },
        ],
        version: "file",
        version_file: "package.json",
        version_pattern: '"version":\\s*"([^"]+)"',
        public: true,
        sha256_summary: true,
        md5_summary: true,
        preserve_paths: false,
        github_release: false,
        github_status: true,
      },
    },
    {
      id: "bb_tokens",
      name: "design-tokens",
      git_url: "https://github.com/acme/design-tokens.git",
      branch: "main",
      build_bot: {
        trigger: "manual",
        source: "tasks",
        tasks: [
          {
            name: "Build",
            runner: "ubuntu-24.04",
            image: "node:22-alpine",
            steps: ["npm ci", "npx style-dictionary build"],
            artifacts: ["build/**"],
          },
        ],
        version: "commit",
        public: false,
        sha256_summary: true,
        md5_summary: true,
        preserve_paths: true,
        github_release: false,
        github_status: false,
      },
    },
  ];
  const cliRuns = [
    ["bbr_cli_14", "running", "refs/tags/v1.8.0", "a9d4e21f", 4, "1.8.0"],
    [
      "bbr_cli_13",
      "succeeded",
      "refs/tags/v1.7.2",
      "3c7be019",
      day * 6,
      "1.7.2",
    ],
    ["bbr_cli_12", "failed", "refs/heads/main", "f01a8c3d", day * 7, ""],
    [
      "bbr_cli_11",
      "succeeded",
      "refs/tags/v1.7.1",
      "8e52d7aa",
      day * 15,
      "1.7.1",
    ],
    [
      "bbr_cli_10",
      "succeeded",
      "refs/tags/v1.7.0",
      "c2b9f604",
      day * 29,
      "1.7.0",
    ],
  ] as const;
  const cliLog = (status: string, commit: string, ref: string) =>
    [
      `Cloning https://github.com/acme/cli.git (${ref.replace(/^refs\/(heads|tags)\//, "")} @ ${commit})`,
      "==> Task 1/2: Test (golang:1.24)",
      "$ go vet ./...",
      "$ go test ./...",
      "ok   github.com/acme/cli/internal/config   0.412s",
      "ok   github.com/acme/cli/internal/deploy   1.087s",
      status === "failed"
        ? "--- FAIL: TestLoginRefresh (0.02s)\n    auth_test.go:88: token expired: want refresh, got error\nFAIL github.com/acme/cli/internal/auth   0.231s\nTask Test failed: exit code 1"
        : "ok   github.com/acme/cli/internal/auth     0.229s",
      ...(status === "failed"
        ? []
        : [
            "==> Task 2/2: Build (golang:1.24)",
            "$ GOOS=linux GOARCH=amd64 go build -o dist/acme-linux-amd64 ./cmd/acme",
            "$ GOOS=darwin GOARCH=arm64 go build -o dist/acme-darwin-arm64 ./cmd/acme",
            ...(status === "running"
              ? []
              : [
                  "$ GOOS=windows GOARCH=amd64 go build -o dist/acme-windows-amd64.exe ./cmd/acme",
                  "Collected 3 artifacts (24.6 MB)",
                  "Published GitHub release and checksums",
                ]),
          ]),
      "",
    ].join("\n");
  const artifacts = (version: string, n: number) => [
    {
      path: `acme-linux-amd64`,
      bytes: 8_412_160 + n * 4096,
      sha256: `4e1d${version.replace(/\./g, "")}a07c93f15b2e86d0c4a9f71e35b28c06d4f19a7e2b5c80d3f6a14e9b7c2d`,
      md5: `9b1f${version.replace(/\./g, "")}e2c47d08a3f6b51c`,
    },
    {
      path: `acme-darwin-arm64`,
      bytes: 8_101_888 + n * 4096,
      sha256: `a83c${version.replace(/\./g, "")}5d1e0b97f24c6a38e9d07b1f52c4a86e3d90b27f1c5e48a6d39b02e7f4c1`,
      md5: `0d7c${version.replace(/\./g, "")}a5e19f43b2d86c07`,
    },
    {
      path: `acme-windows-amd64.exe`,
      bytes: 8_632_320 + n * 4096,
      sha256: `c62f${version.replace(/\./g, "")}9e04a1d73b58c2f6e0a94d17b3c5e82f06a9d41c7b3e5f28d0a64c9e1b7`,
      md5: `5a3e${version.replace(/\./g, "")}c81f07d29b64e3a1`,
    },
  ];
  function buildBotDetail(id: string) {
    const project = buildBots.find((b) => b.id === id) ?? buildBots[0];
    if (project.id !== "bb_cli")
      return {
        project,
        runs: [
          {
            id: `${project.id}_r1`,
            status: "succeeded",
            commit: "7d2e91ac04",
            created: ago(day * 2),
            build_result: { ref: "refs/heads/main", version: "2.3.1" },
          },
        ],
        versions: [],
      };
    return {
      project,
      runs: cliRuns.map(([runId, status, ref, commit, minutes, version]) => ({
        id: runId,
        status,
        commit,
        created: ago(minutes),
        build_result: { ref, version: version || undefined },
      })),
      versions: cliRuns
        .filter(
          ([, status, , , , version]) => status === "succeeded" && version,
        )
        .map(([, , , , , version], n) => ({
          version,
          artifacts: artifacts(version, n),
        })),
    };
  }

  /* -------------------------------------------------------------------------- */
  /* Projects outside storefront: give api and docs something to show.           */

  function seedSiblingProjects(world: World) {
    const { db } = world;
    const containers: Container[] = [
      {
        id: "ctr_api",
        name: "api",
        project_id: "prj_api",
        port: 8080,
        status: "running",
        build_type: "dockerfile",
        active_deployment: "crel_4be71d0",
        release_id: "rel_api",
      },
      {
        id: "ctr_api_worker",
        name: "worker",
        project_id: "prj_api",
        port: 0,
        status: "running",
        build_type: "dockerfile",
        active_deployment: "crel_4be71d0w",
        release_id: "rel_api",
      },
      {
        id: "ctr_docs",
        name: "docs",
        project_id: "prj_docs",
        port: 4321,
        status: "exited",
        build_type: "nixpacks",
        active_deployment: "crel_d03aa9e",
        release_id: "rel_docs",
      },
    ];
    const releases: Release[] = [
      {
        id: "rel_api",
        project_id: "prj_api",
        status: "ready",
        created: ago(48),
        commit: "4be71d0",
        container_releases: ["crel_4be71d0", "crel_4be71d0w"],
        redeployable: true,
      },
      {
        id: "rel_api_prev",
        project_id: "prj_api",
        status: "superseded",
        created: ago(day + 200),
        commit: "91f0c3b",
        redeployable: true,
      },
      {
        id: "rel_docs",
        project_id: "prj_docs",
        status: "ready",
        created: ago(day * 4),
        commit: "d03aa9e",
        container_releases: ["crel_d03aa9e"],
        redeployable: true,
      },
    ];
    for (const [list, add] of [
      [db.containers, containers],
      [db.releases, releases],
    ] as const) {
      for (const record of add)
        if (
          !list.some(
            (item) =>
              item.id === record.id || item.project_id === record.project_id,
          )
        )
          (list as { id: string }[]).push(record);
    }
    if (!db.logs.rel_api) db.logs.rel_api = buildLog("ready", "4be71d0");
    if (!db.logs.rel_docs) db.logs.rel_docs = buildLog("ready", "d03aa9e");
  }

  /* -------------------------------------------------------------------------- */

  const notifications = {
    channels: [
      {
        id: "nch_slack",
        name: "#ops-alerts",
        kind: "slack",
        host: "hooks.slack.com",
        events: [
          "uptime.down",
          "uptime.recovered",
          "deploy.failed",
          "container.oom_killed",
        ],
        enabled: true,
      },
      {
        id: "nch_discord",
        name: "Releases",
        kind: "discord",
        host: "discord.com",
        events: ["deploy.succeeded", "deploy.failed"],
        enabled: true,
      },
      {
        id: "nch_pager",
        name: "PagerDuty bridge",
        kind: "webhook",
        host: "events.pagerduty.com",
        events: ["uptime.down"],
        enabled: false,
      },
    ],
    deliveries: [
      ["nch_discord", "deploy.succeeded", "ok", 204, "", 11],
      ["nch_discord", "deploy.succeeded", "ok", 204, "", 47],
      ["nch_slack", "uptime.recovered", "ok", 200, "", 60 * 5],
      ["nch_slack", "uptime.down", "ok", 200, "", 60 * 5 + 7],
      [
        "nch_slack",
        "deploy.failed",
        "failed",
        0,
        "dial tcp: i/o timeout",
        60 * 9,
      ],
      ["nch_discord", "test", "ok", 204, "", day * 2],
    ].map(([channel_id, event, status, http_status, error, minutes], i) => ({
      id: 880 - i,
      channel_id,
      event,
      status,
      http_status,
      error,
      created_at: ago(minutes as number),
    })),
  };

  const gitops = {
    config: {
      enabled: true,
      mode: "apply",
      repository_url: "",
      integration_id: "ghi_acme",
      repository_id: 701008,
      branch: "main",
      path: "startship/",
      interval_seconds: 300,
    },
    status: {
      result: "in_sync",
      last_commit: "e41c09d2b7a35f80c1d6",
      last_run: ago(3),
      last_success: ago(3),
      drift: { create: 0, update: 0, delete: 0, conflicts: 0 },
    },
  };

  function serviceLog(s?: Service) {
    if (!s) return "";
    if (s.engine === "postgresql")
      return [
        "2026-12-13 15:02:11.418 UTC [1] LOG:  starting PostgreSQL 17.2 on x86_64-pc-linux-musl",
        '2026-12-13 15:02:11.418 UTC [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432',
        "2026-12-13 15:02:11.431 UTC [27] LOG:  database system was shut down at 2026-12-13 15:02:03 UTC",
        "2026-12-13 15:02:11.440 UTC [1] LOG:  database system is ready to accept connections",
        "2026-12-13 15:12:11.522 UTC [25] LOG:  checkpoint starting: time",
        "2026-12-13 15:12:14.108 UTC [25] LOG:  checkpoint complete: wrote 412 buffers (2.5%); write=2.571 s, sync=0.006 s, total=2.587 s",
        "",
      ].join("\n");
    return `${s.name} ready on port ${s.definition?.port ?? ""}\n`;
  }

  return {
    services,
    volumes,
    connections,
    networks,
    apps,
    domains,
    grants,
    certificates,
    backups,
    restores,
    envGroups,
    firewallCatalog,
    firewall,
    integrationList,
    integrations,
    repositories,
    permissionCatalog,
    roleIcons,
    roles,
    users,
    members,
    overrides,
    audit,
    activity,
    buildBots,
    cliRuns,
    cliLog,
    buildBotDetail,
    notifications,
    gitops,
    serviceLog,
    seedSiblingProjects,
    ws,
    GB,
    day,
  };
}

export function installWorkspaceFixtures(world: World) {
  const {
    services,
    volumes,
    connections,
    networks,
    apps,
    domains,
    grants,
    certificates,
    backups,
    restores,
    envGroups,
    firewallCatalog,
    firewall,
    integrationList,
    integrations,
    repositories,
    permissionCatalog,
    roleIcons,
    roles,
    users,
    members,
    overrides,
    audit,
    activity,
    buildBots,
    cliRuns,
    cliLog,
    buildBotDetail,
    notifications,
    gitops,
    serviceLog,
    seedSiblingProjects,
    ws,
    GB,
    day,
  } = createWorkspaceData();
  const { server, db } = world;
  seedSiblingProjects(world);

  // The workspace grants every workspace-level permission, including the
  // ones the base list leaves out.
  const acme = db.workspaces.find((w) => w.id === ws);
  if (acme)
    acme.permissions = [
      ...new Set([...ALL_PERMISSIONS, ...permissionCatalog.map((p) => p.key)]),
    ];

  const inWs =
    <T>(value: (id: string) => T, empty: T) =>
    ({ params }: { params: Record<string, string> }) =>
      params.ws === ws ? value(params.ws) : empty;

  server
    // Catalogs
    .get("catalog", () => engines)
    .get("recipes", () => recipes)
    .get("catalog/status", { source: "remote", updated_at: ago(60 * 5) })
    .get("recipes/status", { source: "remote", updated_at: ago(60 * 5) })
    .get("firewall/catalog", firewallCatalog)
    .get("system/acme", {
      email: "ops@acme.dev",
      directory_url: "https://acme-v02.api.letsencrypt.org/directory",
    })
    // Services and their wiring
    .get(
      "workspaces/:ws/services",
      inWs(() => ({ services }), { services: [] }),
    )
    .get("services/:id", ({ params }) =>
      services.find((s) => s.id === params.id),
    )
    .get("services/:id/placement", {})
    .get("services/:id/logs", ({ params }) => ({
      log: serviceLog(services.find((s) => s.id === params.id)),
    }))
    .get(
      "workspaces/:ws/connections",
      inWs(() => ({ connections }), { connections: [] }),
    )
    .get(
      "workspaces/:ws/volumes",
      inWs(() => ({ volumes }), { volumes: [] }),
    )
    .get(
      "workspaces/:ws/networks",
      inWs(() => ({ networks }), { networks: [] }),
    )
    .get(
      "workspaces/:ws/apps",
      inWs((): RecipeApps => ({ apps, can_manage: true }), {
        apps: [],
        can_manage: true,
      }),
    )
    // Domains and TLS
    .get(
      "workspaces/:ws/domains",
      inWs(() => ({ domains, can_manage: true, grants }), {
        domains: [],
        can_manage: true,
        grants: {},
      }),
    )
    .get(
      "workspaces/:ws/certificates",
      inWs(() => ({ certificates }), { certificates: [] }),
    )
    // Backups
    .get(
      "workspaces/:ws/backups",
      inWs(() => backups, {
        destinations: [],
        targets: [],
        runs: [],
        next: "",
      }),
    )
    .get(
      "workspaces/:ws/restores",
      inWs(() => ({ restores }), { restores: [] }),
    )
    // Env groups
    .get(
      "workspaces/:ws/env-groups",
      inWs(
        (): EnvGroup[] => envGroups.map(({ id, name }) => ({ id, name })),
        [],
      ),
    )
    .get("workspaces/:ws/env-groups/:id", ({ params }) =>
      envGroups.find((g) => g.id === params.id),
    )
    // Firewall
    .get(
      "workspaces/:ws/firewall",
      inWs(() => firewall.policy, null),
    )
    .get(
      "workspaces/:ws/firewall/lists",
      inWs(() => firewall.lists, []),
    )
    .get(
      "workspaces/:ws/firewall/events",
      inWs(() => firewall.events, []),
    )
    // GitHub
    .get(
      "workspaces/:ws/integrations",
      inWs(() => integrations, {
        ...integrations,
        integrations: [],
        avatar_integration_id: undefined,
      }),
    )
    .get("workspaces/:ws/integrations/:id", ({ params }) => {
      const integration = integrationList.find((i) => i.id === params.id);
      return (
        integration && {
          integration,
          repositories: repositories[integration.id] ?? [],
          can_manage: true,
        }
      );
    })
    // People
    .get(
      "workspaces/:ws/members",
      inWs(() => ({ members, can_manage: true }), {
        members: [members[0]],
        can_manage: true,
      }),
    )
    .get("roles", () => roles)
    .get("permissions", () => ({
      permissions: permissionCatalog,
      icons: roleIcons,
    }))
    .get("users", () => users)
    .get("overrides", ({ query }) =>
      overrides.filter(
        (o) =>
          o.scope === query.get("scope") &&
          o.scope_id === query.get("scope_id"),
      ),
    )
    .get("audit", ({ query }) =>
      query.get("workspace_id") && query.get("workspace_id") !== ws
        ? []
        : audit,
    )
    // Settings
    .get(
      "workspaces/:ws/observability",
      inWs(
        () => ({
          version: 3,
          minute_days: 7,
          hour_days: 90,
          log_days: 14,
          log_bytes: 2 * GB,
          effective: {
            minute_days: 7,
            hour_days: 90,
            log_days: 14,
            log_bytes: 2 * GB,
          },
        }),
        null,
      ),
    );

  // Live-only feeds and workspace snapshots.
  const live =
    <T>(value: T, empty: T) =>
    (spec: { workspace_id?: string }) =>
      spec.workspace_id === ws ? value : empty;
  server
    .onLive("services_catalog", {
      entries: engines,
      metadata: { source: "remote", updated_at: ago(60 * 5) },
    })
    .onLive("recipes_catalog", {
      entries: recipes,
      metadata: { source: "remote", updated_at: ago(60 * 5) },
    })
    .onLive("firewall", (spec) =>
      "workspace_id" in spec && spec.workspace_id === ws
        ? firewall
        : {
            ...firewall,
            events: [],
            lists: [],
            policy: { ...firewall.policy, rules: [] },
          },
    )
    .onLive("integrations", (spec) =>
      live(integrations, { ...integrations, integrations: [] })(
        spec as { workspace_id?: string },
      ),
    )
    .onLive("workspace_activity", (spec) =>
      live(activity, [])(spec as { workspace_id?: string }),
    )
    .onLive("status_page", (spec) =>
      live(
        {
          enabled: true,
          slug: "acme",
          title: "Acme Status",
          projects: [ids.project, "prj_api"],
        },
        { enabled: false, slug: "", title: "", projects: [] },
      )(spec as { workspace_id?: string }),
    )
    .onLive("notifications", (spec) =>
      live(notifications, { channels: [], deliveries: [] })(
        spec as { workspace_id?: string },
      ),
    )
    .onLive("gitops", (spec) =>
      live(gitops, {
        ...gitops,
        config: { ...gitops.config, enabled: false },
        status: {
          ...gitops.status,
          result: "",
          last_commit: "",
          last_run: "",
          last_success: "",
        },
      })(spec as { workspace_id?: string }),
    )
    .onLive("build_bots", (spec) =>
      live(buildBots, [])(spec as { workspace_id?: string }),
    )
    .onLive("build_bot", (spec) =>
      "project_id" in spec
        ? buildBotDetail(spec.project_id)
        : { error: "Not found" },
    )
    .onLive("build_bot_log", (spec) => {
      if (!("run_id" in spec)) return { error: "Not found" };
      const found = cliRuns.find(([id]) => id === spec.run_id);
      const [id, status, ref, commit, minutes, version] = found ?? [
        spec.run_id,
        "succeeded",
        "refs/heads/main",
        "7d2e91ac04",
        day * 2,
        "2.3.1",
      ];
      return {
        id,
        status,
        commit,
        created: ago(minutes),
        build_result: { ref, version },
        log: cliLog(status, commit, ref),
      };
    });
}
