import { useEffect, useMemo, useRef } from "react";
import {
  Badge,
  Button,
  Callout,
  Card,
  List,
  LogView,
  Properties,
  Property,
  PropertyLine,
  Sections,
  Spinner,
  Status,
  StatusDot,
  resolveStatus,
} from "../../../ds";
import { Icon } from "../../../components/Icon";
import { formatAgo } from "../../../components/charts";
import type {
  Container,
  DeploymentEnvironment,
  DomainRoute,
  Release,
} from "../../../services/types";
import { parseBuildLog, type BuildStep } from "./buildLog";
import { shortId } from "./DeploymentHistory";

function StepIcon({ state }: { state: BuildStep["state"] }) {
  if (state === "running") return <span className="ds-spinner" />;
  if (state === "failed")
    return (
      <Icon name="x-circle" className="deploy-step-icon" data-state="failed" />
    );
  if (state === "pending")
    return (
      <Icon name="clock" className="deploy-step-icon" data-state="pending" />
    );
  return (
    <Icon name="check-circle" className="deploy-step-icon" data-state="done" />
  );
}

function environmentLabel(
  release: Release,
  environment?: DeploymentEnvironment,
) {
  if (release.preview_id)
    return `Preview · ${release.branch ?? release.preview_id}`;
  return environment?.name ?? "Production";
}

/** The selected deployment: properties, failure reason, build steps and logs. */
export function DeploymentDetail({
  release,
  status,
  active,
  environment,
  containers,
  routes,
  log,
}: {
  release: Release;
  status: string;
  active: boolean;
  environment?: DeploymentEnvironment;
  containers: Container[];
  routes: DomainRoute[];
  log: {
    text?: string;
    status?: string;
    loading: boolean;
    error?: unknown;
  };
}) {
  const parsed = useMemo(
    () => parseBuildLog(log.text, log.status ?? release.status),
    [log.text, log.status, release.status],
  );
  const resolved = resolveStatus(status);
  const created = Date.parse(release.created);
  const own = containers.filter((c) => c.release_id === release.id);
  const shown = own.length ? own : active ? containers : [];
  const domains = active ? routes : [];
  const visit = domains.find((r) => r.url)?.url;
  const lastStep = parsed.steps.at(-1);
  const logRef = useRef<HTMLDivElement>(null);
  const follow = resolved.kind === "building" || resolved.kind === "error";
  // Building logs follow new output and failed logs open at the error, the
  // way Vercel lands you on the failing line.
  useEffect(() => {
    const body = logRef.current?.querySelector(".ds-log-body");
    if (follow && body) body.scrollTop = body.scrollHeight;
  }, [follow, parsed.entries.length]);
  return (
    <Card.Root className="deploy-detail" aria-label="Selected deployment">
      <Card.Header
        title={
          <>
            Deployment{" "}
            <span className="ds-mono ds-fg-2">{shortId(release)}</span>
          </>
        }
        actions={
          <>
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              tooltip="Copy deployment ID"
              aria-label="Copy deployment ID"
              onClick={() => navigator.clipboard?.writeText(release.id)}
            >
              <Icon name="copy" />
            </Button>
            {visit && (
              <Button
                size="sm"
                variant="secondary"
                nativeButton={false}
                render={<a href={visit} target="_blank" rel="noreferrer" />}
              >
                Visit
                <Icon name="external" />
              </Button>
            )}
          </>
        }
      />
      <Card.Body>
        <div className="deploy-detail-body">
          {resolved.kind === "error" && (
            <Callout
              tone="red"
              icon={<Icon name="alert" />}
              title={
                lastStep
                  ? `${lastStep.name.replace(/ \(.*\)$/, "")} step failed`
                  : "Deployment failed"
              }
            >
              <div className="deploy-failure">
                {parsed.failure && (
                  <span className="ds-mono deploy-failure-reason">
                    {parsed.failure}
                  </span>
                )}
                {parsed.exit && (
                  <span className="ds-mono ds-fg-2">{parsed.exit}</span>
                )}
                <span className="ds-fg-2">
                  {active
                    ? "This deployment is not serving traffic."
                    : "The previous deployment keeps serving traffic."}
                </span>
              </div>
            </Callout>
          )}
          <Properties layout="stacked" columns={4}>
            <Property label="Status">
              <Status status={status} meta={active ? "Current" : undefined} />
            </Property>
            <Property label="Created">
              <PropertyLine icon={<Icon name="clock" />}>
                <span title={new Date(release.created).toLocaleString()}>
                  {Number.isNaN(created)
                    ? release.created
                    : formatAgo(created, Date.now())}
                </span>
              </PropertyLine>
            </Property>
            <Property label="Environment">
              <PropertyLine icon={<Icon name="globe" />}>
                {environmentLabel(release, environment)}
              </PropertyLine>
            </Property>
            <Property label="Containers">
              <PropertyLine icon={<Icon name="container" />}>
                <span className="ds-tabular">
                  {release.container_releases?.length || 0}
                </span>
                {release.redeploy_of && (
                  <Badge size="sm" appearance="outline">
                    Redeployed
                  </Badge>
                )}
              </PropertyLine>
            </Property>
            <Property label="Source" className="deploy-detail-wide">
              {release.branch && (
                <PropertyLine icon={<Icon name="branch" />}>
                  <span className="ds-mono">{release.branch}</span>
                </PropertyLine>
              )}
              <PropertyLine icon={<Icon name="commit" />}>
                <span className="ds-mono">{release.commit ?? release.id}</span>
              </PropertyLine>
            </Property>
            <Property label="Domains" className="deploy-detail-wide">
              {domains.length ? (
                domains.slice(0, 3).map((r) => (
                  <PropertyLine key={r.id} icon={<Icon name="globe" />}>
                    {r.url ? (
                      <a
                        className="ds-link"
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {r.host}
                        {r.path_prefix !== "/" && r.path_prefix}
                      </a>
                    ) : (
                      r.host
                    )}
                  </PropertyLine>
                ))
              ) : (
                <span className="ds-fg-3">
                  {active ? "No domains" : "Not serving traffic"}
                </span>
              )}
              {domains.length > 3 && (
                <Badge size="sm" appearance="square">
                  +{domains.length - 3}
                </Badge>
              )}
            </Property>
          </Properties>
        </div>
      </Card.Body>
      <Sections.Root defaultValue={["logs"]} className="deploy-sections">
        <Sections.Item
          value="logs"
          title="Build logs"
          end={
            <>
              {parsed.entries.length > 0 && (
                <span className="ds-tabular">
                  {parsed.entries.length} lines
                </span>
              )}
              {lastStep && <StepIcon state={lastStep.state} />}
            </>
          }
        >
          {log.loading ? (
            <div className="deploy-log-state">
              <Spinner label="Loading build log" />
              <span className="ds-fg-3">Loading build log…</span>
            </div>
          ) : log.error ? (
            <Callout
              tone="red"
              icon={<Icon name="alert" />}
              title="Could not load the build log"
            >
              {log.error instanceof Error
                ? log.error.message
                : String(log.error)}
            </Callout>
          ) : parsed.entries.length ? (
            <div ref={logRef}>
              <LogView
                entries={parsed.entries}
                maxHeight={440}
                timeWidth={String(parsed.entries.length).length * 8 + 16}
                toolbarStart={
                  parsed.steps.length > 0 && (
                    <ol className="deploy-steps" aria-label="Pipeline steps">
                      {parsed.steps.map((s) => (
                        <li key={s.index} data-state={s.state}>
                          <StepIcon state={s.state} />
                          {s.name}
                        </li>
                      ))}
                    </ol>
                  )
                }
              />
            </div>
          ) : (
            <div className="deploy-log-state ds-fg-3">
              {resolved.kind === "queued" || resolved.kind === "building"
                ? "Waiting for build output…"
                : "This deployment has no build output."}
            </div>
          )}
        </Sections.Item>
        <Sections.Item
          value="containers"
          title="Containers"
          disabled={!shown.length}
          end={<span className="ds-tabular">{shown.length || "None"}</span>}
        >
          <List.Root divided>
            {shown.map((c) => (
              <List.Row key={c.id}>
                <List.Cell width={18}>
                  <StatusDot status={resolveStatus(c.status).kind} size="sm" />
                </List.Cell>
                <List.Cell width={160}>
                  <span className="ds-mono ds-truncate">{c.name}</span>
                </List.Cell>
                <List.Cell grow muted>
                  {resolveStatus(c.status).label}
                </List.Cell>
                <List.Cell width={110} muted>
                  {c.build_type ?? "docker"}
                </List.Cell>
                <List.Cell width={72} end muted className="ds-tabular">
                  :{c.port}
                </List.Cell>
              </List.Row>
            ))}
          </List.Root>
        </Sections.Item>
      </Sections.Root>
    </Card.Root>
  );
}
