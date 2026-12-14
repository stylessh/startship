import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initTheme } from "./lib/theme";
import { watchDashboardChunks } from "./lib/dashboardReload";
import "./ds/styles/index.css";
import "../style.css";
import "../traffic.css";
import "../access.css";
import "./styles.css";
import "./uptime.css";
import "./foundation.css";
import "./ds/styles/app.css"; // last: bridges legacy screens onto ds tokens + shell

initTheme();
watchDashboardChunks(import.meta.url);
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App pathname={window.location.pathname} />
  </StrictMode>,
);
