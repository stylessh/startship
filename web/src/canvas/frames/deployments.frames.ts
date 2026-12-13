import { defineFlow } from "../define";
import { NEVER } from "../mock/runtime";
import { ago, buildLog, ids, type World } from "../mock/world";

const route = `/project/${ids.project}/deployments`;

/** Put a new release on top of the history with the given status and log. */
function pushRelease(world: World, status: string, log: string) {
  const { db } = world;
  const release = {
    id: "rel_07",
    project_id: ids.project,
    status,
    created: ago(2),
    commit: "d1e5f9b",
    container_releases: ["crel_d1e5f9b"],
    redeployable: false,
  };
  db.releases.unshift(release);
  db.logs[release.id] = log;
  return release;
}

export default defineFlow({
  feature: "Project",
  flow: "Deployments",
  order: 10,
  frames: [
    {
      id: "ready",
      title: "Ready",
      note: "Latest deployment healthy and serving",
      route,
    },
    {
      id: "building",
      title: "Building",
      note: "New deployment streaming build output",
      route,
      setup: (world) => pushRelease(world, "building", buildLog("building")),
    },
    {
      id: "queued",
      title: "Queued",
      note: "Waiting for a build slot, no output yet",
      route,
      setup: (world) => pushRelease(world, "queued", ""),
    },
    {
      id: "failed",
      title: "Failed",
      note: "Build broke; previous release keeps serving",
      route,
      setup: (world) =>
        pushRelease(world, "failed", buildLog("failed", "d1e5f9b")),
    },
    {
      id: "empty",
      title: "Empty",
      note: "Project has never been deployed",
      route,
      setup: ({ db, project }) => {
        db.releases = [];
        db.logs = {};
        db.containers = [];
        project.active_deployment = undefined;
      },
    },
    {
      id: "loading-page",
      title: "Loading page",
      note: "Project data still in flight",
      route,
      setup: ({ server }) => {
        server.get("releases", NEVER).get("containers", NEVER);
      },
    },
    {
      id: "loading-logs",
      title: "Loading logs",
      note: "History loaded, selected build log in flight",
      route,
      setup: ({ server }) => server.get("releases/:id", NEVER),
    },
    {
      id: "long-logs",
      title: "Long logs",
      note: "~1,850 lines of build output",
      route,
      setup: ({ db }) => {
        db.logs.rel_06 = buildLog("long");
      },
    },
    {
      id: "sleeping",
      title: "Sleeping",
      note: "Active deployment scaled to zero",
      route,
      setup: ({ project }) => {
        project.sleeping = true;
      },
    },
    {
      id: "read-only",
      title: "Read-only member",
      note: "Viewer without deploy permission",
      route,
      setup: ({ project }) => {
        project.permissions = ["project.view", "logs.view"];
      },
    },
    {
      id: "reconnecting",
      title: "Live stream reconnecting",
      note: "WebSocket down, data from last fetch",
      route,
      setup: ({ server }) => {
        server.socket = "disconnected";
      },
    },
  ],
});
