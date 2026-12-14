import type { ReactNode } from "react";
import {
  Badge,
  Button,
  Checkbox,
  Input,
  Kbd,
  SegmentedControl,
  Select,
  Switch,
  Tabs,
} from "../../ds";

/**
 * /design/primitives: every primitive in each variant and size, one per row,
 * tagged with data-parity="<key>" so tools/pixel can measure or capture each
 * one on its own. No chrome, no layout tricks.
 */
function Row({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div className="primitives-row">
      <code>{id}</code>
      <div data-parity={id}>{children}</div>
    </div>
  );
}

const variants = [
  "primary",
  "secondary",
  "tertiary",
  "ghost",
  "danger",
  "link",
] as const;
const sizes = ["xs", "sm", "md", "lg"] as const;
const tones = [
  ["secondary", "neutral"],
  ["primary", "inverted"],
  ["positive", "green"],
  ["warning", "amber"],
  ["negative", "red"],
  ["blue", "blue"],
] as const;

export function PrimitivesPage() {
  return (
    <div className="ds-root primitives">
      {variants.map((v) => (
        <Row key={v} id={`button-${v}`}>
          <Button variant={v}>Save Changes</Button>
        </Row>
      ))}
      {sizes.map((s) => (
        <Row key={s} id={`button-secondary-${s}`}>
          <Button variant="secondary" size={s}>
            Save Changes
          </Button>
        </Row>
      ))}
      {sizes.map((s) => (
        <Row key={s} id={`input-${s}`}>
          <Input size={s} placeholder="Enter a value" style={{ width: 384 }} />
        </Row>
      ))}
      <Row id="select-md">
        <div style={{ width: 224 }}>
          <Select
            aria-label="Country"
            defaultValue="us"
            items={[{ value: "us", label: "United States" }]}
          />
        </div>
      </Row>
      <Row id="tabs">
        <Tabs.Root defaultValue="overview">
          <Tabs.List>
            <Tabs.Tab value="overview">Overview</Tabs.Tab>
            <Tabs.Tab value="pay">Pay</Tabs.Tab>
            <Tabs.Tab value="docs">Documents</Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>
      </Row>
      {tones.map(([name, tone]) => (
        <Row key={name} id={`badge-${name}`}>
          <Badge tone={tone}>Badge</Badge>
        </Row>
      ))}
      <Row id="badge-outline">
        <Badge appearance="outline">Admin</Badge>
      </Row>
      <Row id="switch-off">
        <Switch aria-label="Off" />
      </Row>
      <Row id="switch-on">
        <Switch aria-label="On" defaultChecked />
      </Row>
      <Row id="checkbox-off">
        <Checkbox aria-label="Off" />
      </Row>
      <Row id="checkbox-on">
        <Checkbox aria-label="On" defaultChecked />
      </Row>
      <Row id="segmented">
        <SegmentedControl
          aria-label="Period"
          defaultValue="weekly"
          items={[
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
            { value: "quarterly", label: "Quarterly" },
          ]}
        />
      </Row>
      <Row id="kbd">
        <Kbd>⌘K</Kbd>
      </Row>
    </div>
  );
}
