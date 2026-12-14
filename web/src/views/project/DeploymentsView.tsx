import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useProject } from "../../layouts/ProjectLayout";
import { useSession } from "../../providers/SessionProvider";
import { useUI } from "../../providers/UIProvider";
import { request } from "../../services/api";
import { busyRelease, hasProjectSource } from "../../lib/project";
import { ProjectHeading } from "../../components/ProjectHeading";
import { useLog } from "../../components/LogPanel";
import { Icon } from "../../components/Icon";
import { Button, EmptyState, TooltipProvider } from "../../ds";
import { HookRuns, Promotion } from "./DeploymentLifecycle";
import { CanaryRollout, type CanaryStatus } from "./CanaryRollout";
import { useLiveFeed } from "../../providers/LiveProvider";
import { useOOMEvents } from "./ResourceLimits";
import type { Release } from "../../services/types";
import { DeploymentHistory } from "./deployments/DeploymentHistory";
import { DeploymentDetail } from "./deployments/DeploymentDetail";
import { DeploymentStats } from "./deployments/DeploymentStats";
import "../../ds/styles/index.css";
import "./deployments/deployments.css";

export function DeploymentsView() {
  const {
      project,
      releases,
      refresh,
      environment,
      environments,
      containers = [],
      routes = [],
    } = useProject(),
    { can } = useSession(),
    ui = useUI();
  const [params, setParams] = useSearchParams();
  const [pending, setPending] = useState(false);
  const oom = useOOMEvents(project.id);
  const canary = useLiveFeed<CanaryStatus>(
    environment?.kind === "persistent"
      ? {
          topic: "canary",
          project_id: project.id,
          environment_id: environment.id,
        }
      : null,
  );
  const selectedRelease =
    releases.find((r) => r.id === params.get("release")) ?? releases[0];
  const selected = selectedRelease?.id ?? "";
  const log = useLog(selected);
  const busy =
    busyRelease(releases[0]) || pending || Boolean(canary.data?.rollout);
  const blocked =
    environment &&
    (environment.kind === "preview" || environment.state !== "enabled");
  const canDeploy = can("deploy", project);
  const buildDisabled =
    busy || blocked || !hasProjectSource(project) || !canDeploy;
  const target =
    environment &&
    `projects/${project.id}/environments/${environment.id}/deployments`;
  const activeRelease =
    releases.find((r) => r.id === project.active_deployment) ??
    releases.find((r) => ["ready", "running"].includes(r.status));
  const statusOf = (r: Release) =>
    project.sleeping && r.id === project.active_deployment
      ? "sleeping"
      : r.status;
  const outOfMemory = (r: Release) =>
    oom.some(
      (e) => e.deployment_id && r.container_releases?.includes(e.deployment_id),
    );

  async function deploy(action: "clean" | "cached" | "rollback") {
    const redeploy = action === "rollback";
    if (
      redeploy &&
      target &&
      !window.confirm(
        "Roll back this environment? Application files and images are reused, but volume data is not restored. Confirm that the application is compatible with the current data.",
      )
    )
      return;
    setPending(true);
    try {
      await request(
        target
          ? redeploy
            ? `${target}/${selected}/rollback`
            : target
          : `projects/${project.id}/${redeploy ? "redeploy" : "deploy"}`,
        redeploy
          ? target
            ? { confirm_compatibility: true }
            : { deployment_id: selected }
          : { no_cache: action === "clean" },
      );
      setParams({}, { replace: true });
      await refresh();
      ui.notify("Project deployment queued");
    } finally {
      setPending(false);
    }
  }

  return (
    <TooltipProvider>
      <ProjectHeading
        title="Deployments"
        actions={
          <span className="ds-root deploy-actions">
            {!selectedRelease?.preview_id && (
              <Button
                size="md"
                variant="secondary"
                disabled={
                  busy || blocked || !log.data?.redeployable || !canDeploy
                }
                onClick={() => ui.run(() => deploy("rollback"))}
              >
                <Icon name="restore" />
                {target ? "Roll back selected" : "Redeploy selected"}
              </Button>
            )}
            <Button
              size="md"
              variant="secondary"
              className="deployment-cached-action"
              disabled={buildDisabled}
              onClick={() => ui.run(() => deploy("cached"))}
            >
              Re-deploy from cache
            </Button>
            <Button
              size="md"
              variant="primary"
              disabled={buildDisabled}
              loading={pending}
              onClick={() => ui.run(() => deploy("clean"))}
            >
              <Icon name="plus" />
              Deploy
            </Button>
          </span>
        }
      />
      <div className="ds-root deploy-page">
        <DeploymentStats
          releases={releases}
          activeRelease={activeRelease}
          activeStatus={activeRelease && statusOf(activeRelease)}
          running={containers.filter((c) => c.status === "running").length}
          total={containers.length}
        />
        {selectedRelease ? (
          <div className="deploy-layout">
            <DeploymentHistory
              releases={releases}
              selected={selected}
              onSelect={(id) => setParams({ release: id }, { replace: true })}
              statusOf={statusOf}
              outOfMemory={outOfMemory}
              active={activeRelease?.id}
            />
            <DeploymentDetail
              key={selected}
              release={selectedRelease}
              status={statusOf(selectedRelease)}
              active={selectedRelease.id === activeRelease?.id}
              environment={environment}
              containers={containers}
              routes={routes}
              log={{
                text: log.data?.log,
                status: log.data?.status,
                loading: log.isFetching && !log.data,
                error: log.error,
              }}
            />
          </div>
        ) : (
          <section
            className="ds-card deploy-empty"
            aria-label="Deployment history"
          >
            <EmptyState
              icon={<Icon name="rocket" />}
              title="No deployments yet"
              description={
                hasProjectSource(project)
                  ? "Deploy this project to build it and see the logs here."
                  : "Connect a Git repository or upload a ZIP in Source, then deploy."
              }
              actions={
                <Button
                  variant="primary"
                  disabled={buildDisabled}
                  onClick={() => ui.run(() => deploy("clean"))}
                >
                  Deploy now
                </Button>
              }
            />
          </section>
        )}
      </div>
      {environment?.kind === "persistent" && (
        <CanaryRollout
          key={environment.id}
          status={canary.data}
          unavailable={
            Boolean(canary.error) || canary.status === "disconnected"
          }
          busy={Boolean(busyRelease(releases[0]) || pending)}
        />
      )}
      {environment?.kind === "persistent" &&
        environments?.some(
          (other) => other.id !== environment.id && other.kind === "persistent",
        ) &&
        can("deploy", project) && (
          <Promotion key={environment.id} busy={Boolean(busy || blocked)} />
        )}
      {target && selected && environment.kind === "persistent" && (
        <HookRuns key={selected} deployment={selected} />
      )}
    </TooltipProvider>
  );
}
