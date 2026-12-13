import { Badge, Card, StatusDot, resolveStatus } from "../../../ds";
import { Icon } from "../../../components/Icon";
import { formatAgo } from "../../../components/charts";
import type { Release } from "../../../services/types";

export const shortId = (r: Release) =>
  r.commit?.slice(0, 7) || r.id.slice(0, 7);

const containerCount = (r: Release) => {
  const n = r.container_releases?.length || 0;
  return `${n} container${n === 1 ? "" : "s"}`;
};

/** Dense, Linear-style list of releases; selecting one opens it on the right. */
export function DeploymentHistory({
  releases,
  selected,
  onSelect,
  statusOf,
  outOfMemory,
  active,
}: {
  releases: Release[];
  selected: string;
  onSelect: (id: string) => void;
  statusOf: (r: Release) => string;
  outOfMemory: (r: Release) => boolean;
  active?: string;
}) {
  const now = Date.now();
  return (
    <Card.Root className="deploy-history" aria-label="Deployment history">
      <Card.Header title="History" meta={releases.length} />
      <ul className="deploy-history-list">
        {releases.map((r) => {
          const status = statusOf(r);
          const resolved = resolveStatus(status);
          const created = Date.parse(r.created);
          return (
            <li key={r.id}>
              <button
                type="button"
                className="deploy-history-row"
                aria-pressed={selected === r.id}
                data-selected={selected === r.id || undefined}
                onClick={() => onSelect(r.id)}
              >
                <span className="deploy-history-line">
                  <StatusDot status={resolved.kind} size="sm" />
                  <span className="ds-mono deploy-history-id">
                    {shortId(r)}
                  </span>
                  {r.id === active && (
                    <Badge size="sm" tone="blue">
                      Current
                    </Badge>
                  )}
                  <time
                    className="deploy-history-time ds-tabular"
                    dateTime={r.created}
                    title={new Date(r.created).toLocaleString()}
                  >
                    {Number.isNaN(created) ? "" : formatAgo(created, now)}
                  </time>
                </span>
                <span className="deploy-history-meta">
                  <span
                    className="deploy-history-status"
                    data-status={resolved.kind}
                  >
                    {resolved.label}
                  </span>
                  {r.branch && !r.preview_id && (
                    <span className="deploy-history-branch">
                      <Icon name="branch" />
                      <span className="ds-truncate">{r.branch}</span>
                    </span>
                  )}
                  <span>{containerCount(r)}</span>
                  {r.redeploy_of && <span>Redeployed</span>}
                </span>
                {(r.preview_id || outOfMemory(r)) && (
                  <span className="deploy-history-tags">
                    {r.preview_id && (
                      <Badge size="sm" tone="violet">
                        Preview · {r.branch}
                      </Badge>
                    )}
                    {outOfMemory(r) && (
                      <Badge size="sm" tone="red">
                        Out of memory
                      </Badge>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Card.Root>
  );
}
