import { describe, expect, it } from "vitest";
import { parseBuildLog } from "./buildLog";

const log = [
  "Cloning https://example.com/app.git",
  "==> 1/3 Build (nixpacks)",
  "#6 npm WARN deprecated glob@7.2.3",
  "#8 Failed to compile.",
  "#8 Type error: Property 'total' does not exist on type 'Cart'.",
  '#8 ERROR: process "/bin/sh -c npm run build" did not complete successfully: exit code: 1',
  "Deployment failed: build step exited with code 1",
  "",
].join("\n");

describe("parseBuildLog", () => {
  it("numbers lines, finds steps and the specific failure", () => {
    const parsed = parseBuildLog(log, "failed");
    expect(parsed.entries).toHaveLength(7);
    expect(parsed.entries[2].level).toBe("warn");
    expect(parsed.steps).toMatchObject([
      {
        index: 1,
        total: 3,
        name: "Build (nixpacks)",
        state: "failed",
        lines: 6,
      },
    ]);
    expect(parsed.failure).toBe(
      "Type error: Property 'total' does not exist on type 'Cart'.",
    );
    expect(parsed.exit).toBe("build step exited with code 1");
  });
  it("marks the last step running while a build is in progress", () => {
    const parsed = parseBuildLog("==> 1/3 Build\n==> 2/3 Test\n", "testing");
    expect(parsed.steps.map((s) => s.state)).toEqual(["done", "running"]);
    expect(parsed.failure).toBeUndefined();
  });
  it("handles an empty log", () => {
    expect(parseBuildLog("", "queued")).toEqual({ entries: [], steps: [] });
  });
});
