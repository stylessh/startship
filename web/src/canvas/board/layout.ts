import { groupFrames, type ResolvedFrame } from "../registry";

export const FRAME_GAP = 96;
export const FLOW_LABEL = 80;
export const FLOW_GAP = 240;
/** Space above each wrapped row for frame labels. */
export const LABEL_ROOM = 64;
export const SECTION_PAD = 96;
export const SECTION_HEADER = 120;
export const SECTION_GAP = 240;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface PlacedFrame extends Rect {
  frame: ResolvedFrame;
}
export interface PlacedFlow extends Rect {
  flow: string;
  frames: PlacedFrame[];
}
export interface PlacedSection extends Rect {
  feature: string;
  flows: PlacedFlow[];
}

/**
 * Features sit side by side as sections; inside a section each flow is a
 * block of frames read left to right, wrapping after `columns` frames.
 */
export function layoutBoard(list: ResolvedFrame[]) {
  const sections: PlacedSection[] = [];
  let sx = 0;
  const y = 0;
  for (const group of groupFrames(list)) {
    const section: PlacedSection = {
      feature: group.feature,
      flows: [],
      x: sx,
      y,
      w: 0,
      h: 0,
    };
    let rowY = y + SECTION_HEADER;
    let width = 0;
    for (const flow of group.flows) {
      const placed: PlacedFrame[] = [];
      let top = rowY + FLOW_LABEL;
      let right = sx + SECTION_PAD;
      for (let i = 0; i < flow.frames.length; i += flow.columns) {
        const row = flow.frames.slice(i, i + flow.columns);
        let x = sx + SECTION_PAD;
        for (const frame of row) {
          placed.push({ frame, x, y: top, w: frame.width, h: frame.height });
          x += frame.width + FRAME_GAP;
        }
        right = Math.max(right, x - FRAME_GAP);
        top += Math.max(...row.map((f) => f.height)) + FRAME_GAP + LABEL_ROOM;
      }
      const bottom = top - FRAME_GAP - LABEL_ROOM;
      section.flows.push({
        flow: flow.flow,
        frames: placed,
        x: sx + SECTION_PAD,
        y: rowY,
        w: right - sx - SECTION_PAD,
        h: bottom - rowY,
      });
      width = Math.max(width, right + SECTION_PAD - sx);
      rowY = bottom + FLOW_GAP;
    }
    section.w = width;
    section.h = rowY - FLOW_GAP + SECTION_PAD - y;
    sections.push(section);
    sx += section.w + SECTION_GAP;
  }
  const placed = sections.flatMap((s) => s.flows.flatMap((f) => f.frames));
  const bounds: Rect = {
    x: 0,
    y: 0,
    w: Math.max(0, sx - SECTION_GAP),
    h: Math.max(0, ...sections.map((s) => s.h)),
  };
  return { sections, placed, bounds };
}
