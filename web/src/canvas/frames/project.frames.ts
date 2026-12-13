import { defineFlow } from "../define";
import { ids } from "../mock/world";

const at = (section: string) => `/project/${ids.project}/${section}`;

export default defineFlow({
  feature: "Project",
  flow: "Pages",
  order: 20,
  frames: [
    { id: "overview", title: "Overview", route: at("overview") },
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
