/**
 * Frame registry for the design canvas.
 *
 * Add a file anywhere under `src/canvas/frames/` named `*.frames.ts(x)` that
 * default-exports `defineFlow({...})` (or an array of them). The board picks
 * it up automatically; no central list to edit.
 */
import type { FlowDef, FrameDef } from "./define";

export type { FlowDef, FrameDef } from "./define";

export interface ResolvedFrame extends FrameDef {
  /** Globally unique key: `${feature}/${flow}/${id}` slugified. */
  key: string;
  feature: string;
  flow: string;
  width: number;
  height: number;
  columns: number;
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const modules = import.meta.glob<{ default: FlowDef | FlowDef[] }>(
  "./frames/**/*.frames.{ts,tsx}",
  { eager: true },
);

export const flows: FlowDef[] = Object.values(modules)
  .flatMap((module) => module.default)
  .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));

export const frames: ResolvedFrame[] = flows.flatMap((flow) =>
  flow.frames.map((frame) => ({
    width: 1440,
    height: 900,
    ...frame,
    feature: flow.feature,
    flow: flow.flow,
    columns: flow.columns ?? 4,
    key: [flow.feature, flow.flow, frame.id].map(slug).join("/"),
  })),
);

export interface FeatureGroup {
  feature: string;
  flows: { flow: string; columns: number; frames: ResolvedFrame[] }[];
}
export function groupFrames(list = frames): FeatureGroup[] {
  const groups: FeatureGroup[] = [];
  for (const frame of list) {
    let group = groups.find((g) => g.feature === frame.feature);
    if (!group) groups.push((group = { feature: frame.feature, flows: [] }));
    let flow = group.flows.find((f) => f.flow === frame.flow);
    if (!flow)
      group.flows.push(
        (flow = { flow: frame.flow, columns: frame.columns, frames: [] }),
      );
    flow.frames.push(frame);
  }
  return groups;
}

export const frameUrl = (frame: ResolvedFrame, theme?: string) =>
  `/canvas-frame.html?frame=${encodeURIComponent(frame.key)}${
    theme ? `&theme=${theme}` : ""
  }${frame.route ? `#${frame.route}` : ""}`;
