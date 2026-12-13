import { defineFlow } from "../define";

export default [
  defineFlow({
    feature: "Account & system",
    flow: "Account",
    order: 40,
    frames: [
      { id: "workspaces", title: "All workspaces", route: "/workspaces" },
      { id: "account", title: "Account", route: "/account" },
    ],
  }),
  defineFlow({
    feature: "Account & system",
    flow: "System",
    order: 41,
    frames: [
      { id: "node", title: "Node settings", route: "/system" },
      { id: "nodes", title: "Nodes", route: "/system/nodes" },
      { id: "policies", title: "Policies", route: "/system/policies" },
      { id: "firewall", title: "Network firewall", route: "/system/network-firewall" },
      { id: "github", title: "GitHub app", route: "/system/github" },
      { id: "migrations", title: "Migrations", route: "/system/migrations" },
      { id: "updates", title: "Updates", route: "/system/updates" },
      { id: "users", title: "Users", route: "/system/users" },
      { id: "roles", title: "Roles", route: "/system/roles" },
      { id: "audit", title: "Audit log", route: "/system/audit" },
    ],
  }),
];
