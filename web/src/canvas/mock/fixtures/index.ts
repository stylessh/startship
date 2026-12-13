/**
 * Domain fixtures. Each module registers default handlers for one area of
 * the app so every page renders populated out of the box. Frames override
 * any of them in `setup`.
 */
import type { World } from "../world";
import { installProjectFixtures } from "./project";
import { installWorkspaceFixtures } from "./workspace";
import { installSystemFixtures } from "./system";

export function installFixtures(world: World) {
  installProjectFixtures(world);
  installWorkspaceFixtures(world);
  installSystemFixtures(world);
}
