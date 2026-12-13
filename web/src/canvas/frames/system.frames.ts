import { defineFlow } from "../define";
import { fail } from "../mock/runtime";
import { setUpdateInfo, systemData } from "../mock/fixtures/system";

export default [
  defineFlow({
    feature: "Account & system",
    flow: "Auth",
    order: 39,
    frames: [
      {
        id: "sign-in",
        title: "Sign in",
        route: "/",
        note: "No session: /api/me answers 401.",
        setup: ({ server }) => {
          server.get("me", fail(401, "Not signed in"));
        },
      },
      {
        id: "first-run",
        title: "First-run setup",
        route: "/",
        note: "Fresh install: no administrator yet.",
        setup: ({ server }) => {
          server.get("setup", { required: true });
        },
      },
      {
        id: "temporary-password",
        title: "Temporary password",
        route: "/",
        note: "Account must change its password; reload lost the temporary one.",
        setup: ({ server, db }) => {
          server.get("me", { ...db.user, must_change_password: true });
        },
      },
    ],
  }),
  defineFlow({
    feature: "Account & system",
    flow: "Account",
    order: 40,
    frames: [
      { id: "workspaces", title: "All workspaces", route: "/workspaces" },
      { id: "account", title: "Account", route: "/account" },
      {
        id: "appearance",
        title: "Appearance",
        route: "/account/appearance",
      },
      { id: "sessions", title: "Sessions", route: "/account/sessions" },
      { id: "tokens", title: "Tokens", route: "/account/tokens" },
      { id: "activity", title: "Activity", route: "/account/activity" },
    ],
  }),
  defineFlow({
    feature: "Account & system",
    flow: "System",
    order: 41,
    frames: [
      { id: "node", title: "Node settings", route: "/system", height: 3900 },
      { id: "nodes", title: "Nodes", route: "/system/nodes" },
      { id: "policies", title: "Policies", route: "/system/policies" },
      {
        id: "firewall",
        title: "Network firewall",
        route: "/system/network-firewall",
      },
      {
        id: "github",
        title: "GitHub app",
        route: "/system/github",
        after: (doc) => {
          doc.querySelector(".github-app-manual")?.setAttribute("open", "");
        },
      },
      {
        id: "migrations",
        title: "Migrations",
        route: "/system/migrations",
        height: 1800,
      },
      { id: "updates", title: "Updates", route: "/system/updates" },
      {
        id: "update-available",
        title: "Update available",
        route: "/system/updates",
        note: "0.25.0 released; self-update configured.",
        setup: (world) => setUpdateInfo(world, systemData().updateAvailable),
        after: (doc) => {
          doc
            .querySelector<HTMLDetailsElement>(".update-notes")
            ?.setAttribute("open", "");
        },
      },
      { id: "users", title: "Users", route: "/system/users" },
      { id: "roles", title: "Roles", route: "/system/roles" },
      { id: "audit", title: "Audit log", route: "/system/audit" },
    ],
  }),
];
