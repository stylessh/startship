import type { CSSProperties } from "react";
import { Icon } from "../../components/Icon";
import {
  AppShell,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  ButtonGroup,
  Callout,
  Card,
  List,
  LogView,
  MainScroll,
  Menu,
  Meter,
  Metric,
  Page,
  Properties,
  Property,
  PropertyLine,
  Sections,
  Shot,
  SideSection,
  Sidebar,
  Sparkline,
  Split,
  Status,
  StatusDot,
  Tabs,
  Timeline,
  Toolbar,
  Topbar,
  Widget,
  resolveStatus,
} from "../../ds";
import {
  activity,
  buildLog,
  containers,
  deployment,
  durations,
  errors,
  history,
  hooks,
  latency,
  project,
  requests,
  type SliceState,
} from "./mock";

const navigation: Array<[string, Array<[string, string, string?]>]> = [
  [
    "",
    [
      ["Overview", "grid"],
      ["Deployments", "rocket"],
      ["Logs", "logs"],
      ["Containers", "container"],
      ["Connections", "plug"],
      ["Volumes", "hard-drive"],
    ],
  ],
  [
    "Observe",
    [
      ["Traffic", "traffic"],
      ["Requests", "search"],
      ["Uptime", "uptime"],
      ["Scheduled jobs", "clock"],
    ],
  ],
  [
    "Configure",
    [
      ["Domains", "globe"],
      ["Source", "branch"],
      ["Pipeline", "pipeline"],
      ["Environment", "lock"],
      ["Settings", "settings", "chevron"],
    ],
  ],
];

export function DemoSidebar({ active = "Deployments" }: { active?: string }) {
  return (
    <Sidebar.Root aria-label="Project navigation">
      <Sidebar.Header>
        <Menu.Root>
          <Menu.Trigger className="ds-sidebar-switcher">
            <Avatar name={project.workspace} size={20} shape="square" />
            <span className="ds-truncate">{project.workspace}</span>
            <Badge size="sm" tone="blue">
              {project.plan}
            </Badge>
            <Icon name="chevron" />
          </Menu.Trigger>
          <Menu.Content>
            <Menu.Label>Switch workspace</Menu.Label>
            <Menu.Item>
              <Avatar name="Acme" size={18} shape="square" />
              Acme
              <Icon name="check" className="ds-menu-end" />
            </Menu.Item>
            <Menu.Item>
              <Avatar name="Side Projects" size={18} shape="square" />
              Side Projects
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item>
              <Icon name="plus" />
              Create workspace
            </Menu.Item>
          </Menu.Content>
        </Menu.Root>
      </Sidebar.Header>
      <Sidebar.Search />
      <Sidebar.Body>
        {navigation.map(([label, items]) => (
          <Sidebar.Section key={label || "main"} label={label || undefined}>
            {items.map(([name, icon, caret]) => (
              <Sidebar.Item
                key={name}
                icon={<Icon name={icon} />}
                label={name}
                active={name === active}
                hasChildren={!!caret}
              />
            ))}
          </Sidebar.Section>
        ))}
      </Sidebar.Body>
      <Sidebar.Footer>
        <div className="ds-sidebar-promo">
          <strong>Enable deployment protection</strong>
          <p>Require sign-in before anyone can open preview URLs.</p>
        </div>
        <div className="ds-sidebar-user">
          <Avatar name={deployment.author} size={20} />
          <span className="ds-truncate">{deployment.author}</span>
          <Button variant="ghost" size="xs" iconOnly tooltip="Account">
            <Icon name="more" />
          </Button>
        </div>
      </Sidebar.Footer>
    </Sidebar.Root>
  );
}

function PreviewMock() {
  return (
    <div className="design-preview" aria-hidden="true">
      <div className="design-preview-nav">
        <span />
        <i />
        <i />
        <i />
      </div>
      <div className="design-preview-hero">
        <b />
        <em />
        <em style={{ width: "38%" }} />
        <span />
      </div>
      <div className="design-preview-grid">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} />
        ))}
      </div>
    </div>
  );
}

function DetailsCard({ state }: { state: SliceState }) {
  const statusLabel =
    state === "ready"
      ? "running"
      : state === "building"
        ? "building"
        : "failed";
  return (
    <Card.Root>
      <Card.Header
        title="Deployment details"
        actions={
          <>
            <Button size="sm" variant="secondary">
              <Icon name="logs" />
              Logs
            </Button>
            {state === "ready" ? (
              <>
                <Button size="sm" variant="secondary">
                  <Icon name="restore" />
                  Instant rollback
                </Button>
                <ButtonGroup variant="primary" size="sm">
                  <Button size="sm" variant="primary">
                    Visit
                  </Button>
                  <Menu.Root>
                    <Menu.Trigger
                      render={
                        <Button
                          size="sm"
                          variant="primary"
                          iconOnly
                          aria-label="Visit options"
                        />
                      }
                    >
                      <Icon name="chevron" />
                    </Menu.Trigger>
                    <Menu.Content align="end">
                      {deployment.domains.map((d) => (
                        <Menu.Item key={d}>
                          <Icon name="globe" />
                          {d}
                        </Menu.Item>
                      ))}
                    </Menu.Content>
                  </Menu.Root>
                </ButtonGroup>
              </>
            ) : state === "building" ? (
              <Button size="sm" variant="secondary" intent="danger">
                Cancel build
              </Button>
            ) : (
              <Button size="sm" variant="primary">
                <Icon name="refresh" />
                Redeploy
              </Button>
            )}
            <Menu.Root>
              <Menu.Trigger
                render={
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    tooltip="More actions"
                  />
                }
              >
                <Icon name="more" />
              </Menu.Trigger>
              <Menu.Content align="end">
                <Menu.Item>
                  <Icon name="refresh" />
                  Redeploy from cache
                </Menu.Item>
                <Menu.Item>
                  <Icon name="rocket" />
                  Redeploy without cache
                </Menu.Item>
                <Menu.Item>
                  <Icon name="next" />
                  Promote to staging…
                </Menu.Item>
                <Menu.Separator />
                <Menu.Item>
                  <Icon name="copy" />
                  Copy deployment ID
                </Menu.Item>
                <Menu.Item>
                  <Icon name="terminal" />
                  Open terminal
                </Menu.Item>
              </Menu.Content>
            </Menu.Root>
          </>
        }
      />
      <Card.Body>
        <div className="design-details">
          {state === "error" ? (
            <Shot tone="error">
              <div className="design-failed">
                <div className="design-failed-head">
                  <Icon name="alert" />
                  Build failed
                </div>
                <p className="ds-mono">
                  Cannot find module '@acme/ui/grid' imported from
                  app/products/page.tsx
                </p>
              </div>
            </Shot>
          ) : (
            <Shot>
              {state === "building" ? (
                <span className="ds-inline ds-fg-3">
                  <span className="ds-spinner" /> Building preview…
                </span>
              ) : (
                <PreviewMock />
              )}
            </Shot>
          )}
          <Properties layout="stacked" columns={4}>
            <Property label="Created">
              <PropertyLine
                icon={<Avatar name={deployment.author} size={16} />}
              >
                {deployment.author.split(" ")[0]}{" "}
                <span className="ds-fg-2">{deployment.created}</span>
              </PropertyLine>
            </Property>
            <Property label="Status">
              <Status
                status={statusLabel}
                meta={state === "ready" ? "Latest" : undefined}
              />
            </Property>
            <Property label="Duration">
              <PropertyLine icon={<Icon name="clock" />}>
                <span className="ds-tabular">{durations[state]}</span>{" "}
                <span className="ds-fg-2">
                  {state === "building" ? "" : deployment.createdAgo}
                </span>
              </PropertyLine>
            </Property>
            <Property label="Environment">
              <PropertyLine icon={<Icon name="globe" />}>
                {deployment.environment}
              </PropertyLine>
              {state === "ready" && null}
            </Property>
            <Property
              label="Domains"
              style={{ gridColumn: "1 / -1" } as CSSProperties}
            >
              <PropertyLine icon={<Icon name="globe" />}>
                <a className="ds-link" href="#">
                  {deployment.domains[0]}
                </a>{" "}
                <Badge size="sm" appearance="square">
                  +1
                </Badge>
              </PropertyLine>
              <PropertyLine icon={<Icon name="link" />}>
                <span className="ds-fg-2">{deployment.domains[2]}</span>
              </PropertyLine>
            </Property>
            <Property
              label="Source"
              style={{ gridColumn: "1 / -1" } as CSSProperties}
            >
              <PropertyLine icon={<Icon name="branch" />}>
                <span className="ds-mono">{deployment.branch}</span>
              </PropertyLine>
              <PropertyLine icon={<Icon name="commit" />}>
                <span className="ds-mono">{deployment.commit}</span>{" "}
                {deployment.message}
              </PropertyLine>
            </Property>
          </Properties>
        </div>
      </Card.Body>
    </Card.Root>
  );
}

function SectionIcon({
  status,
}: {
  status: "ready" | "building" | "error" | "queued";
}) {
  if (status === "ready")
    return <Icon name="check-circle" className="design-ok" />;
  if (status === "error")
    return <Icon name="x-circle" className="design-bad" />;
  if (status === "building") return <span className="ds-spinner" />;
  return <Icon name="clock" className="design-wait" />;
}

function DeploySections({ state }: { state: SliceState }) {
  const log = buildLog(state);
  const after = state === "ready" ? "ready" : "queued";
  return (
    <Sections.Root defaultValue={state === "ready" ? ["summary"] : ["logs"]}>
      <Sections.Item
        value="logs"
        title="Build logs"
        end={
          <>
            <span className="ds-tabular">{durations[state]}</span>
            <SectionIcon status={state} />
          </>
        }
      >
        <LogView entries={log} maxHeight={360} />
      </Sections.Item>
      <Sections.Item
        value="summary"
        title="Deployment summary"
        disabled={state !== "ready"}
        end={
          <>
            {state === "ready" && <span>3 containers</span>}
            <SectionIcon status={after} />
          </>
        }
      >
        <List.Root divided>
          {containers.map((c) => (
            <List.Row key={c.name} interactive>
              <List.Cell width={18}>
                <StatusDot status={resolveStatus(c.status).kind} size="sm" />
              </List.Cell>
              <List.Cell width={120}>
                <span className="ds-mono">{c.name}</span>
              </List.Cell>
              <List.Cell width={80} muted>
                {c.service}
              </List.Cell>
              <List.Cell grow muted>
                <span className="ds-truncate ds-mono">{deployment.image}</span>
              </List.Cell>
              <List.Cell width={64} muted className="ds-tabular">
                {c.cpu}% cpu
              </List.Cell>
              <List.Cell width={72} muted className="ds-tabular">
                {c.memLabel}
              </List.Cell>
              <List.Cell width={64} end muted className="ds-tabular">
                {c.uptime}
              </List.Cell>
            </List.Row>
          ))}
        </List.Root>
      </Sections.Item>
      <Sections.Item
        value="hooks"
        title="Deployment hooks"
        disabled={state !== "ready"}
        end={<SectionIcon status={after} />}
      >
        <List.Root divided>
          {hooks.map((h) => (
            <List.Row key={h.name}>
              <List.Cell width={18}>
                <StatusDot status="ready" size="sm" />
              </List.Cell>
              <List.Cell grow>{h.name}</List.Cell>
              <List.Cell width={96}>
                <Badge size="sm" appearance="outline">
                  {h.phase}
                </Badge>
              </List.Cell>
              <List.Cell width={48} end muted className="ds-tabular">
                {h.duration}
              </List.Cell>
            </List.Row>
          ))}
        </List.Root>
      </Sections.Item>
      <Sections.Item
        value="domains"
        title="Assigning domains"
        disabled={state !== "ready"}
        end={<SectionIcon status={after} />}
      >
        <List.Root divided>
          {deployment.domains.map((d) => (
            <List.Row key={d}>
              <List.Cell width={18}>
                <Icon name="globe" />
              </List.Cell>
              <List.Cell grow>{d}</List.Cell>
              <List.Cell end muted>
                TLS · Let's Encrypt
              </List.Cell>
            </List.Row>
          ))}
        </List.Root>
      </Sections.Item>
    </Sections.Root>
  );
}

function WidgetRow({ state }: { state: SliceState }) {
  const live = state === "ready";
  return (
    <div className="ds-grid" style={{ "--_cols": 4 } as CSSProperties}>
      <Widget
        href="#"
        title="Requests"
        subtitle="24h"
        end={<Icon name="chevronRight" />}
      >
        <Metric value="18.4k" delta="+12%" trend="up" size="sm" />
        <Sparkline data={requests} color="var(--blue-9)" height={32} />
      </Widget>
      <Widget
        href="#"
        title="Error rate"
        subtitle="24h"
        end={<Icon name="chevronRight" />}
      >
        <Metric value="0.31" unit="%" delta="+0.08" trend="down" size="sm" />
        <Sparkline data={errors} color="var(--red-9)" height={32} />
      </Widget>
      <Widget
        href="#"
        title="p95 latency"
        subtitle="24h"
        end={<Icon name="chevronRight" />}
      >
        <Metric value="131" unit="ms" size="sm" />
        <Sparkline data={latency} color="var(--violet-9)" height={32} />
      </Widget>
      <Widget
        href="#"
        title="Uptime"
        subtitle="30d"
        end={
          live ? (
            <Badge size="sm" tone="green">
              Operational
            </Badge>
          ) : (
            <Badge size="sm">No data</Badge>
          )
        }
      >
        <Metric
          value={live ? "99.98" : "—"}
          unit={live ? "%" : undefined}
          size="sm"
        />
        <div className="design-uptime" aria-hidden="true">
          {Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              data-state={!live ? "none" : i === 17 ? "warn" : "ok"}
            />
          ))}
        </div>
      </Widget>
    </div>
  );
}

function HistoryCard() {
  return (
    <Card.Root>
      <Card.Header
        title="Recent deployments"
        meta={history.length}
        actions={
          <Button size="sm" variant="ghost">
            View all
            <Icon name="chevronRight" />
          </Button>
        }
      />
      <Card.Body flush>
        <List.Root>
          {history.map((h) => (
            <List.Row key={h.id} interactive selected={h.current}>
              <List.Cell width={84}>
                <Status
                  status={h.status}
                  label={<span className="ds-mono">{h.id}</span>}
                />
              </List.Cell>
              <List.Cell grow>
                <span className="ds-truncate">{h.message}</span>
              </List.Cell>
              <List.Cell width={150} muted>
                <Icon name="branch" />
                <span className="ds-truncate ds-mono">{h.branch}</span>
              </List.Cell>
              <List.Cell width={88}>
                <Badge
                  size="sm"
                  tone={h.env === "Production" ? "neutral" : "violet"}
                >
                  {h.env}
                </Badge>
              </List.Cell>
              <List.Cell width={40} muted className="ds-tabular">
                {h.duration}
              </List.Cell>
              <List.Cell width={56} end muted>
                <Avatar name={h.author} size={18} />
                {h.ago}
              </List.Cell>
            </List.Row>
          ))}
        </List.Root>
      </Card.Body>
    </Card.Root>
  );
}

function SidePanel({ state }: { state: SliceState }) {
  const live = state === "ready";
  return (
    <>
      <SideSection title="Properties">
        <Properties>
          <Property label="Status">
            <Status
              status={
                live ? "running" : state === "building" ? "building" : "failed"
              }
            />
          </Property>
          <Property label="Environment">
            {deployment.environment}
            {live && (
              <Badge size="sm" tone="blue">
                Current
              </Badge>
            )}
          </Property>
          <Property label="Deployment">
            <span className="ds-mono">{deployment.id}</span>
          </Property>
          <Property label="Node">{deployment.node}</Property>
          <Property label="Image">
            <span className="ds-tabular">{deployment.imageSize}</span>
          </Property>
          <Property label="Strategy">Rolling · 2 replicas</Property>
        </Properties>
      </SideSection>
      <SideSection
        title="Resources"
        action={<span className="ds-fg-3">{live ? "live" : "—"}</span>}
      >
        <div className="ds-stack">
          <Meter
            label="CPU"
            value={live ? 17 : 0}
            valueLabel={live ? "0.68 / 4 vCPU" : "—"}
          />
          <Meter
            label="Memory"
            value={live ? 47 : 0}
            valueLabel={live ? "1.1 / 2.4 GB" : "—"}
          />
          <Meter
            label="Disk"
            value={live ? 82 : 0}
            valueLabel={live ? "16.4 / 20 GB" : "—"}
            color="var(--amber-9)"
          />
        </div>
      </SideSection>
      <SideSection title="Activity">
        {state === "error" ? (
          <Callout tone="red" icon={<Icon name="alert" />} title="Build failed">
            The previous deployment keeps serving traffic.
          </Callout>
        ) : (
          <Timeline
            items={(state === "building" ? activity.slice(3) : activity).map(
              (a) => ({
                label: a.label,
                time: a.time,
                dot: <StatusDot status={a.kind} size="sm" />,
              }),
            )}
          />
        )}
      </SideSection>
    </>
  );
}

export function DeploymentSlice({ state }: { state: SliceState }) {
  return (
    <AppShell sidebar={<DemoSidebar />}>
      <Topbar
        start={
          <Button variant="ghost" size="sm">
            <span className="design-project-mark" aria-hidden="true">
              <Icon name="rocket" />
            </span>
            {project.name}
            <Icon name="chevron" />
          </Button>
        }
        center={
          <Breadcrumb
            items={[
              { label: "Deployments", href: "#" },
              { label: deployment.short },
            ]}
          />
        }
        end={
          <Button variant="ghost" size="sm" iconOnly tooltip="Project actions">
            <Icon name="more" />
          </Button>
        }
      />
      <Tabs.Root defaultValue="deployment">
        <Toolbar>
          <Tabs.List>
            <Tabs.Tab value="deployment">Deployment</Tabs.Tab>
            <Tabs.Tab value="logs">Logs</Tabs.Tab>
            <Tabs.Tab value="resources">Resources</Tabs.Tab>
            <Tabs.Tab value="source">Source</Tabs.Tab>
          </Tabs.List>
        </Toolbar>
      </Tabs.Root>
      <Split side={<SidePanel state={state} />} sideWidth={300}>
        <MainScroll>
          <Page maxWidth={1120}>
            <DetailsCard state={state} />
            <DeploySections state={state} />
            <WidgetRow state={state} />
            <HistoryCard />
          </Page>
        </MainScroll>
      </Split>
    </AppShell>
  );
}
