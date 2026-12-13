import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";
import { Icon } from "../../components/Icon";
import {
  Avatar,
  Badge,
  Button,
  ButtonGroup,
  Callout,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  Field,
  Input,
  Kbd,
  List,
  LogView,
  Menu,
  Meter,
  Metric,
  Page,
  PageHeader,
  Popover,
  Properties,
  Property,
  SearchInput,
  Sections,
  SegmentedControl,
  Select,
  Sparkline,
  Status,
  Switch,
  Tabs,
  Tooltip,
  Widget,
} from "../../ds";
import { buildLog, requests } from "./mock";

const RAMPS = [
  "gray",
  "blue",
  "green",
  "amber",
  "red",
  "violet",
  "pink",
  "orange",
  "cyan",
  "lime",
];

function Block({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section className="design-block">
      <header>
        <h2 className="ds-heading">{title}</h2>
        {note && <p className="ds-fg-2">{note}</p>}
      </header>
      <div className="design-block-body">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="design-row">
      {label && <span className="design-row-label">{label}</span>}
      <div
        className="ds-inline"
        style={{ flexWrap: "wrap", "--_gap": "8px" } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}

export function Tokens() {
  return (
    <>
      <Block
        title="Color ramps"
        note="12 steps per hue. 1–2 backgrounds, 3–5 component states, 6–8 borders, 9–10 solid, 11–12 text."
      >
        <div className="design-ramps">
          {RAMPS.map((ramp) => (
            <div key={ramp} className="design-ramp">
              <span className="design-row-label">{ramp}</span>
              {Array.from({ length: 12 }, (_, i) => (
                <span
                  key={i}
                  className="design-swatch"
                  title={`--${ramp}-${i + 1}`}
                  style={{ background: `var(--${ramp}-${i + 1})` }}
                >
                  {i + 1}
                </span>
              ))}
            </div>
          ))}
        </div>
      </Block>
      <Block
        title="Surfaces"
        note="Back to front. The shadow carries the edge."
      >
        <div className="design-surfaces">
          {["app", "surface", "raised", "subtle", "inset", "overlay"].map(
            (s) => (
              <div key={s} style={{ background: `var(--bg-${s})` }}>
                <span className="ds-mono">--bg-{s}</span>
              </div>
            ),
          )}
        </div>
        <div className="design-surfaces">
          {["border", "sm", "md", "lg"].map((s) => (
            <div
              key={s}
              style={{
                background: "var(--bg-raised)",
                boxShadow: `var(--shadow-${s})`,
              }}
            >
              <span className="ds-mono">--shadow-{s}</span>
            </div>
          ))}
        </div>
      </Block>
      <Block
        title="Type"
        note="Inter for UI, Geist Mono for code, IDs and logs. 13px is the default."
      >
        {[
          ["3xl", "32", "Deployments"],
          ["2xl", "24", "Deployments"],
          ["xl", "20", "Deployment details"],
          ["lg", "16", "Build logs"],
          ["md", "14", "Production checklist"],
          ["sm", "13", "Cache product grid queries at the edge"],
          ["xs", "12", "Last deployed 2h ago by Alan"],
          ["2xs", "11", "TEAM · CURRENT"],
        ].map(([k, px, text]) => (
          <div key={k} className="design-type-row">
            <span className="design-row-label ds-mono">
              {k} · {px}
            </span>
            <span
              style={{
                fontSize: `var(--text-${k})`,
                fontWeight: ["3xl", "2xl", "xl"].includes(k) ? 600 : 400,
                letterSpacing: ["3xl", "2xl", "xl"].includes(k)
                  ? "var(--tracking-display)"
                  : undefined,
              }}
            >
              {text}
            </span>
          </div>
        ))}
        <div className="design-type-row">
          <span className="design-row-label ds-mono">mono · 12</span>
          <span className="ds-mono">
            16:04:37.672 Cloning github.com/acme/storefront (commit 3f9c2ab)
          </span>
        </div>
      </Block>
      <Block title="Radius and spacing">
        <Row>
          {["2xs", "xs", "sm", "md", "lg", "xl", "2xl"].map((r) => (
            <div
              key={r}
              className="design-radius"
              style={{ borderRadius: `var(--radius-${r})` }}
            >
              {r}
            </div>
          ))}
        </Row>
        <Row>
          {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((s) => (
            <div key={s} className="design-space">
              <span style={{ width: `var(--space-${s})` }} />
              {s * 4}
            </div>
          ))}
        </Row>
      </Block>
    </>
  );
}

export function Gallery() {
  const [dialog, setDialog] = useState(false);
  const [env, setEnv] = useState("production");
  return (
    <>
      <Block
        title="Button"
        note="Primary inverts gray 12. Secondary is a raised surface. Tertiary and ghost for quiet actions."
      >
        {(
          [
            "primary",
            "secondary",
            "tertiary",
            "ghost",
            "danger",
            "accent",
          ] as const
        ).map((v) => (
          <Row key={v} label={v}>
            {(["xs", "sm", "md", "lg"] as const).map((s) => (
              <Button key={s} variant={v} size={s}>
                <Icon name="rocket" />
                Deploy
              </Button>
            ))}
            <Button variant={v} iconOnly tooltip="More" shortcut="⌘K">
              <Icon name="more" />
            </Button>
            <Button variant={v} loading>
              Deploying
            </Button>
            <Button variant={v} disabled>
              Disabled
            </Button>
          </Row>
        ))}
        <Row label="intent danger">
          <Button variant="ghost" intent="danger">
            <Icon name="trash" />
            Delete
          </Button>
          <Button variant="secondary" intent="danger">
            Cancel build
          </Button>
        </Row>
        <Row label="group">
          <ButtonGroup variant="primary" size="sm">
            <Button size="sm" variant="primary">
              Visit
            </Button>
            <Button size="sm" variant="primary" iconOnly aria-label="Options">
              <Icon name="chevron" />
            </Button>
          </ButtonGroup>
          <ButtonGroup>
            <Button variant="secondary">Day</Button>
            <Button variant="secondary">Week</Button>
            <Button variant="secondary">Month</Button>
          </ButtonGroup>
        </Row>
      </Block>

      <Block
        title="Status and badges"
        note="Status is lifecycle (dot + label). Badge is metadata."
      >
        <Row label="status">
          {[
            "running",
            "building",
            "queued",
            "failed",
            "canceled",
            "sleeping",
          ].map((s) => (
            <Status key={s} status={s} />
          ))}
          <Status status="running" meta="Latest" />
        </Row>
        <Row label="soft">
          {(
            [
              "neutral",
              "inverted",
              "green",
              "amber",
              "red",
              "blue",
              "violet",
              "pink",
              "orange",
              "cyan",
              "accent",
            ] as const
          ).map((t) => (
            <Badge key={t} tone={t}>
              {t}
            </Badge>
          ))}
        </Row>
        <Row label="outline · square">
          <Badge appearance="outline">pre-deploy</Badge>
          <Badge appearance="outline">
            <Icon name="branch" />
            main
          </Badge>
          <Badge appearance="square">+1</Badge>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
          <Avatar name="Alan Moreno" />
          <Avatar name="Acme" shape="square" size={24} />
        </Row>
      </Block>

      <Block title="Inputs">
        <div className="ds-grid" style={{ "--_cols": 3 } as CSSProperties}>
          <Field
            label="Project name"
            description="Lowercase letters, numbers and dashes."
          >
            <Input defaultValue="acme-storefront" />
          </Field>
          <Field label="Search" description="Shortcut hint on the right.">
            <SearchInput placeholder="Find in logs" shortcut="⌘F" />
          </Field>
          <Field label="Build command" error="Command is required.">
            <Input placeholder="pnpm build" />
          </Field>
        </div>
        <Row label="select">
          <Select
            aria-label="Environment"
            value={env}
            onValueChange={setEnv}
            items={[
              { value: "production", label: "Production" },
              { value: "staging", label: "Staging" },
              { value: "preview", label: "Preview" },
            ]}
          />
          <Select
            aria-label="Range"
            size="sm"
            defaultValue="24h"
            items={[
              { value: "1h", label: "Last hour" },
              { value: "24h", label: "Last 24 hours" },
              { value: "7d", label: "Last 7 days" },
            ]}
          />
        </Row>
        <Row label="toggles">
          <Switch defaultChecked aria-label="Auto deploy" />
          <Switch aria-label="Sleep when idle" />
          <Checkbox defaultChecked aria-label="Use cache" />
          <Checkbox aria-label="Clean build" />
          <SegmentedControl
            aria-label="View"
            defaultValue="list"
            items={[
              { value: "list", label: "List", icon: <Icon name="logs" /> },
              { value: "grid", label: "Grid", icon: <Icon name="grid" /> },
            ]}
          />
        </Row>
      </Block>

      <Block title="Tabs">
        <Tabs.Root defaultValue="deployment">
          <Tabs.List>
            <Tabs.Tab value="deployment">Deployment</Tabs.Tab>
            <Tabs.Tab value="logs">Logs</Tabs.Tab>
            <Tabs.Tab value="resources" count={3}>
              Resources
            </Tabs.Tab>
            <Tabs.Tab value="source">Source</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
        <div className="design-underline">
          <Tabs.Root defaultValue="overview">
            <Tabs.List variant="underline">
              <Tabs.Tab value="overview">Overview</Tabs.Tab>
              <Tabs.Tab value="issues">Issues</Tabs.Tab>
              <Tabs.Tab value="updates">Updates</Tabs.Tab>
            </Tabs.List>
          </Tabs.Root>
        </div>
      </Block>

      <Block
        title="Overlays"
        note="Menu, popover, tooltip and dialog share one floating surface."
      >
        <Row>
          <Menu.Root>
            <Menu.Trigger render={<Button variant="secondary" />}>
              Actions
              <Icon name="chevron" />
            </Menu.Trigger>
            <Menu.Content>
              <Menu.Label>Deployment</Menu.Label>
              <Menu.Item>
                <Icon name="refresh" />
                Redeploy
                <Kbd>R</Kbd>
              </Menu.Item>
              <Menu.Item>
                <Icon name="restore" />
                Roll back
              </Menu.Item>
              <Menu.CheckboxItem defaultChecked>Auto deploy</Menu.CheckboxItem>
              <Menu.Separator />
              <Menu.Item intent="danger">
                <Icon name="trash" />
                Delete deployment
              </Menu.Item>
            </Menu.Content>
          </Menu.Root>
          <Popover.Root>
            <Popover.Trigger render={<Button variant="secondary" />}>
              Share
            </Popover.Trigger>
            <Popover.Content align="start">
              <div className="ds-stack" style={{ width: 280 }}>
                <strong>Share preview</strong>
                <Input placeholder="Add people or emails…" />
                <span className="ds-fg-2">
                  Only workspace members can comment.
                </span>
              </div>
            </Popover.Content>
          </Popover.Root>
          <Tooltip content="Copy deployment ID" shortcut="⌘C">
            <Button variant="secondary" iconOnly aria-label="Copy">
              <Icon name="copy" />
            </Button>
          </Tooltip>
          <Dialog.Root open={dialog} onOpenChange={setDialog}>
            <Dialog.Trigger render={<Button variant="secondary" />}>
              Open dialog
            </Dialog.Trigger>
            <Dialog.Content>
              <Dialog.Header
                title="Roll back production?"
                description="Application files and images are reused. Volume data is not restored."
              />
              <Dialog.Body>
                <Callout
                  tone="amber"
                  icon={<Icon name="alert" />}
                  title="Check data compatibility"
                >
                  Migrations that ran after 9bd11c8 stay applied.
                </Callout>
              </Dialog.Body>
              <Dialog.Footer>
                <Dialog.Close render={<Button variant="ghost" />}>
                  Cancel
                </Dialog.Close>
                <Button variant="primary" onClick={() => setDialog(false)}>
                  Roll back
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Root>
        </Row>
      </Block>

      <Block title="Cards and widgets">
        <div className="ds-grid" style={{ "--_cols": 4 } as CSSProperties}>
          <Widget
            href="#"
            title="Runtime logs"
            description="View and debug runtime logs and errors"
          />
          <Widget
            href="#"
            title="Observability"
            description="Monitor app health and performance"
          />
          <Widget
            href="#"
            title="Speed insights"
            end={
              <Badge size="sm" tone="amber">
                No data
              </Badge>
            }
            description="Performance from real users"
          />
          <Widget
            href="#"
            title="Firewall"
            end={
              <Badge size="sm" tone="blue">
                New
              </Badge>
            }
            description="Block bots and abusive traffic"
          />
        </div>
        <div className="ds-grid" style={{ "--_cols": 3 } as CSSProperties}>
          <Widget
            title="Requests"
            subtitle="24h"
            end={<Icon name="chevronRight" />}
          >
            <Metric value="18.4k" delta="+12%" trend="up" />
            <Sparkline data={requests} />
          </Widget>
          <Card.Root>
            <Card.Header title="Production checklist" meta="4/6" />
            <Card.Body className="ds-stack">
              <Meter label="Setup" value={66} valueLabel="4 of 6" />
            </Card.Body>
            <Card.Footer>Push to main to update production.</Card.Footer>
          </Card.Root>
          <Card.Root>
            <Card.Body>
              <EmptyState
                icon={<Icon name="rocket" />}
                title="No deployments yet"
                description="Connect a repository or push an image to deploy."
                actions={
                  <Button variant="primary" size="sm">
                    Connect Git
                  </Button>
                }
              />
            </Card.Body>
          </Card.Root>
        </div>
        <Callout
          tone="blue"
          icon={<Icon name="info" />}
          title="3 recommendations"
          action={
            <Button size="sm" variant="secondary">
              Review
            </Button>
          }
        >
          Enable build cache and deployment protection for faster, safer
          releases.
        </Callout>
      </Block>

      <Block title="Sections, properties, lists">
        <Sections.Root defaultValue={["a"]}>
          <Sections.Item
            value="a"
            title="Deployment settings"
            end={
              <Badge size="sm" tone="blue">
                3 recommendations
              </Badge>
            }
          >
            <div className="ds-card-body">
              <Properties>
                <Property label="Build command">
                  <span className="ds-mono">pnpm build</span>
                </Property>
                <Property label="Output">Dockerfile</Property>
                <Property label="Node">22.x</Property>
              </Properties>
            </div>
          </Sections.Item>
          <Sections.Item
            value="b"
            title="Deployment checks"
            end={<Icon name="check-circle" className="design-ok" />}
          >
            <div className="ds-card-body ds-fg-2">All checks passed.</div>
          </Sections.Item>
          <Sections.Item
            value="c"
            title="Assigning domains"
            disabled
            end={<Icon name="clock" className="design-wait" />}
          />
        </Sections.Root>
        <Card.Root>
          <Card.Body flush>
            <List.Root>
              <List.Group
                title="Building"
                count={1}
                icon={<Status status="building" label="" />}
              >
                <List.Row interactive>
                  <List.Cell width={70} muted className="ds-mono">
                    e19b44d
                  </List.Cell>
                  <List.Cell grow>
                    Add size filter to collection pages
                  </List.Cell>
                  <List.Cell end muted>
                    now
                  </List.Cell>
                </List.Row>
              </List.Group>
              <List.Group
                title="Ready"
                count={2}
                icon={<Status status="running" label="" />}
              >
                <List.Row interactive selected>
                  <List.Cell width={70} muted className="ds-mono">
                    7f3a9c1
                  </List.Cell>
                  <List.Cell grow>
                    Cache product grid queries at the edge
                  </List.Cell>
                  <List.Cell>
                    <Badge size="sm">Production</Badge>
                  </List.Cell>
                  <List.Cell width={32} end muted>
                    2h
                  </List.Cell>
                </List.Row>
                <List.Row interactive>
                  <List.Cell width={70} muted className="ds-mono">
                    9bd11c8
                  </List.Cell>
                  <List.Cell grow>Fix CLS on product hero image</List.Cell>
                  <List.Cell width={32} end muted>
                    1d
                  </List.Cell>
                </List.Row>
              </List.Group>
            </List.Root>
          </Card.Body>
        </Card.Root>
      </Block>

      <Block title="Log view">
        <Card.Root>
          <LogView entries={buildLog("error")} maxHeight={260} />
        </Card.Root>
      </Block>
    </>
  );
}

export function GalleryPage({ tokens }: { tokens?: boolean }) {
  return (
    <div className="design-gallery ds-root">
      <Page maxWidth={1080}>
        <PageHeader
          title={tokens ? "Tokens" : "Components"}
          description="Startship design system · Base UI primitives, plain CSS, light and dark."
        />
        {tokens ? <Tokens /> : <Gallery />}
      </Page>
    </div>
  );
}
