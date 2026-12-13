/**
 * Types and helpers for declaring canvas frames. Frame files import from
 * here (not from `registry.ts`, which eagerly imports every frame file).
 */
import type { ReactNode } from "react";
import type { World } from "./mock/world";

export interface FrameDef {
  /** Stable slug, unique within its flow. Used in URLs and snapshot names. */
  id: string;
  title: string;
  /** One line shown under the title on the board. */
  note?: string;
  /** Hash route rendered by the real app, e.g. `/project/prj_storefront/deployments`. */
  route?: string;
  /**
   * Render something other than a full page (a single component, a dialog,
   * a design-system specimen). The app's global CSS and providers are loaded.
   */
  render?: () => ReactNode;
  /** Viewport size of the frame in CSS pixels. Defaults to 1440×900. */
  width?: number;
  height?: number;
  /** Put the world into this frame's state: mutate `world.db`, add handlers. */
  setup?: (world: World) => void;
  /** Runs in the frame after the app mounted (open a menu, scroll a panel…). */
  after?: (doc: Document) => void | Promise<void>;
}

export interface FlowDef {
  /** Top-level grouping on the board, e.g. "Project". */
  feature: string;
  /** A row of frames inside the feature, e.g. "Deployments". */
  flow: string;
  /** Frames per row before wrapping. Defaults to 4. */
  columns?: number;
  /** Lower numbers render first. Features sort by their lowest flow order. */
  order?: number;
  frames: FrameDef[];
}

export const defineFlow = (flow: FlowDef) => flow;
