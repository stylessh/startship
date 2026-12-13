import type { LogEntry, LogLevel } from "../../../ds";

export interface BuildStep {
  /** Index in the server's "==> i/n Name" markers, 1-based. */
  index: number;
  total: number;
  name: string;
  /** First line of the step in the parsed entries. */
  line: number;
  lines: number;
  state: "done" | "running" | "failed" | "pending";
}

export interface ParsedLog {
  entries: LogEntry[];
  steps: BuildStep[];
  /** The line that explains a failure, when the log has one. */
  failure?: string;
  /** The daemon's closing "Deployment failed: …" line, when it adds detail. */
  exit?: string;
}

const STEP = /^==> (\d+)\/(\d+) (.+)$/;
const ERROR =
  /(^|\b)(error|err!|failed|failure|fatal|panic|exit code: [1-9])(\b|:)/i;
const WARN = /(^|\b)(warn|warning|deprecated)(\b|:)/i;
const MUTED = /^(#\d+ (\[internal\]|transferring|DONE|CACHED)|#\d+ \S+ done$)/;

function level(text: string): LogLevel | undefined {
  if (ERROR.test(text)) return "error";
  if (WARN.test(text)) return "warn";
  if (MUTED.test(text)) return "muted";
  return undefined;
}

/**
 * Splits a Startship build log into numbered lines, pipeline steps (from the
 * daemon's "==> 1/3 Build (nixpacks)" markers) and the failure reason.
 */
export function parseBuildLog(
  log: string | undefined,
  status?: string,
): ParsedLog {
  const lines = (log ?? "").replace(/\r/g, "").replace(/\n+$/, "");
  if (!lines) return { entries: [], steps: [] };
  const raw = lines.split("\n");
  const width = String(raw.length).length;
  const entries: LogEntry[] = [];
  const steps: BuildStep[] = [];
  raw.forEach((text, i) => {
    const step = STEP.exec(text);
    if (step) {
      steps.push({
        index: Number(step[1]),
        total: Number(step[2]),
        name: step[3],
        line: i,
        lines: 0,
        state: "done",
      });
    }
    entries.push({
      id: i,
      time: String(i + 1).padStart(width, " "),
      text,
      level: step ? "info" : level(text),
    });
  });
  steps.forEach((s, i) => {
    s.lines = (steps[i + 1]?.line ?? raw.length) - s.line;
  });
  const failed = status === "failed" || status === "error";
  const busy =
    !failed &&
    !["ready", "running", "superseded", "succeeded"].includes(status ?? "");
  const last = steps.at(-1);
  if (last && failed) last.state = "failed";
  if (last && busy) last.state = "running";
  let failure: string | undefined;
  let exit: string | undefined;
  if (failed) {
    exit = [...raw].reverse().find((l) => /^Deployment failed:/.test(l));
    const scope = raw.slice(last?.line ?? 0);
    // The first specific error in the failing step beats the generic wrapper
    // lines ("did not complete successfully", "Deployment failed: …").
    failure =
      scope.find(
        (l) =>
          ERROR.test(l) &&
          !/^Deployment failed:|did not complete successfully|^#\d+ (Failed to compile\.?)$/i.test(
            l,
          ),
      ) ?? exit;
  }
  const clean = (l?: string) =>
    l?.replace(/^#\d+ /, "").replace(/^Deployment failed: /, "");
  return {
    entries,
    steps,
    failure: clean(failure),
    exit: exit && clean(exit) !== clean(failure) ? clean(exit) : undefined,
  };
}
