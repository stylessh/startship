import { defineFlow } from "../define";
import { ids } from "../mock/world";

const at = (section = "") =>
  `/workspace/${ids.workspace}${section ? `/${section}` : ""}`;

export default defineFlow({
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
