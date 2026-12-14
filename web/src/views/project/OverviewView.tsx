import { Link } from "react-router-dom";
import { useProject } from "../../layouts/ProjectLayout";
import { ProjectHeading } from "../../components/ProjectHeading";
import { BlueprintButton } from "../../components/BlueprintDialog";
import { ResourceTransfer } from "../../components/ResourceTransfer";
import { ScopedActivityTabs } from "../../components/ScopedActivityTabs";
import { Badge } from "../../components/ui";
import { formatAgo } from "../../components/charts/scale";
import { Icon } from "../../components/Icon";
import { useSession } from "../../providers/SessionProvider";
import { useUI } from "../../providers/UIProvider";
import { request } from "../../services/api";

export function OverviewView() {
  const { project, releases, containers, routes, previews, environments } =
    useProject();
  const production = environments?.find((e) => e.production)?.id;
  const { can } = useSession(),
    ui = useUI();
  const liveReleases = releases.filter((release) => !release.preview_id);
  const base = `/project/${project.id}`;
  const current =
    liveReleases.find((release) => release.id === project.active_deployment) ||
    liveReleases[0];
  const currentStatus =
    current && project.sleeping && current.id === project.active_deployment
      ? "sleeping"
      : current?.status || "";
  const hosts = [
    ...new Set(
      routes
        .filter(
          (route) =>
            !route.environment_id || route.environment_id === production,
        )
        .map((route) => route.host),
    ),
  ];
  const liveUrl = hosts[0] ? `https://${hosts[0]}` : undefined;
  return (
    <>
      <ProjectHeading
        title={project.name}
        actions={
          <>
            {can("project.settings", project) && (
              <BlueprintButton
                kind="projects"
                id={project.id}
                workspaceId={project.workspace_id}
              />
            )}
            {can("project.delete", project) && (
              <ResourceTransfer
                kind="projects"
                id={project.id}
                name={project.name}
                workspaceId={project.workspace_id}
              />
            )}
          </>
        }
      />
      <ScopedActivityTabs scope="project" resource={project} />
      <div className="page-split project-overview-layout">
        <div className="page-main">
          <section className="page-section" aria-label="Production deployment">
            <div className="surface deployment-hero">
              <div className="surface-head">
                <h2>Production deployment</h2>
                <div className="row">
                  <Link className="button" to={`${base}/deployments`}>
                    Deployments
                  </Link>
                  {liveUrl && (
                    <a
                      className="button primary"
                      href={liveUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Visit <Icon name="external" />
                    </a>
                  )}
                </div>
              </div>
              {current ? (
                <div className="surface-body">
                  <dl className="properties-grid">
                    <div>
                      <dt>Status</dt>
                      <dd>
                        <span
                          className="status-line"
                          data-tone={tone(currentStatus)}
                        >
                          {statusLabel(currentStatus)}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt>Created</dt>
                      <dd>
                        <time dateTime={current.created}>
                          {ago(current.created)}
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>Commit</dt>
                      <dd className="mono">
                        <Icon name="commit" />
                        {short(current)}
                      </dd>
                    </div>
                    <div>
                      <dt>Containers</dt>
                      <dd>{containers.length} running</dd>
                    </div>
                  </dl>
                  {hosts.length > 0 && (
                    <dl className="properties-grid">
                      <div>
                        <dt>Domains</dt>
                        <dd className="deployment-hero-domains">
                          {hosts.slice(0, 3).map((host) => (
                            <a
                              key={host}
                              href={`https://${host}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <Icon name="globe" />
                              {host}
                            </a>
                          ))}
                          {hosts.length > 3 && (
                            <Link to={`${base}/domains`} className="muted">
                              +{hosts.length - 3} more
                            </Link>
                          )}
                        </dd>
                      </div>
                    </dl>
                  )}
                </div>
              ) : (
                <div className="surface-body overview-empty">
                  <strong>Ready for your first deployment</strong>
                  <p>Your latest builds will appear here.</p>
                </div>
              )}
              <div className="surface-foot">
                <span>
                  {project.source_archive
                    ? "Deploys come from an uploaded archive."
                    : project.auto_deploy
                      ? `Pushes to ${project.branch || "main"} deploy automatically.`
                      : "Deploy on push is off. Deploy from the deployments page."}
                </span>
              </div>
            </div>
          </section>

          <section className="page-section">
            <div className="page-section-head">
              <h2>Recent deployments</h2>
              <Link to={`${base}/deployments`} className="subtle-link">
                View all <Icon name="next" />
              </Link>
            </div>
            {liveReleases.length ? (
              <div className="rows">
                {liveReleases.slice(0, 5).map((release) => {
                  const status =
                    project.sleeping && release.id === project.active_deployment
                      ? "sleeping"
                      : release.status;
                  return (
                    <Link
                      key={release.id}
                      to={`${base}/deployments?release=${encodeURIComponent(release.id)}`}
                    >
                      <div className="row-main">
                        <Icon name="branch" />
                        <div className="row-title">
                          <strong className="mono">{short(release)}</strong>
                          <span>
                            {release.branch || project.branch || "main"}
                            {release.id === project.active_deployment &&
                              " · Current"}
                          </span>
                        </div>
                      </div>
                      <div className="row-meta">
                        <Badge status={status} />
                        <time dateTime={release.created}>
                          {ago(release.created)}
                        </time>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="empty-block">
                <strong>No deployments yet</strong>
                <p>Your latest builds will appear here.</p>
                <Link className="button" to={`${base}/deployments`}>
                  Open deployments
                </Link>
              </div>
            )}
          </section>
          {project.previews && (
            <section className="page-section" aria-label="Previews">
              <div className="page-section-head">
                <h2>
                  Previews <span className="count">{previews.length}</span>
                </h2>
              </div>
              <div className="rows preview-rows">
                {previews.length ? (
                  previews.map((preview) => {
                    const latest = releases.find(
                      (release) => release.preview_id === preview.id,
                    );
                    const status = preview.sleeping
                      ? "sleeping"
                      : [
                            "queued",
                            "building",
                            "testing",
                            "starting",
                            "ready",
                          ].includes(latest?.status || preview.status)
                        ? "building"
                        : latest?.status || preview.status;
                    return (
                      <div className="preview-row" key={preview.id}>
                        <div className="preview-row-heading">
                          <span className="release-id">
                            <Icon name="branch" />
                            {preview.branch}
                          </span>
                          <Badge status={status} />
                        </div>
                        <div className="preview-row-details">
                          <code className="small muted">
                            {preview.commit?.slice(0, 7) || "No commit yet"}
                          </code>
                          {can("deploy", project) && (
                            <button
                              className="subtle-link"
                              type="button"
                              aria-label={`Remove preview ${preview.branch}`}
                              onClick={() =>
                                ui.dialog({
                                  title: `Remove preview ${preview.branch}?`,
                                  description:
                                    "This stops its containers and removes its preview address. The live release is unaffected.",
                                  submit: "Remove preview",
                                  onSubmit: async () => {
                                    await request(
                                      `projects/${project.id}/previews/${preview.id}`,
                                      undefined,
                                      "DELETE",
                                    );
                                    ui.notify("Preview removed");
                                  },
                                })
                              }
                            >
                              Remove
                            </button>
                          )}
                        </div>
                        {preview.addresses?.map((address) => (
                          <a
                            className="preview-address"
                            key={address}
                            href={address}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {address}
                            <Icon name="next" />
                          </a>
                        ))}
                      </div>
                    );
                  })
                ) : (
                  <p className="small muted">
                    No previews yet. Push to another branch to deploy one.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
        <aside className="page-aside" aria-label="Project at a glance">
          <div className="aside-group">
            <h2>Project information</h2>
            <dl className="properties">
              <div>
                <dt>{project.source_archive ? "Source" : "Repository"}</dt>
                <dd>
                  <Link to={`${base}/source`}>
                    {project.source_archive ||
                      project.github?.repository ||
                      repoName(project.git_url) ||
                      "Connect a source"}
                  </Link>
                </dd>
              </div>
              {!project.source_archive && (
                <div>
                  <dt>Branch</dt>
                  <dd>
                    <Icon name="branch" />
                    {project.branch || "main"}
                  </dd>
                </div>
              )}
              <div>
                <dt>Containers</dt>
                <dd>
                  <Link to={`${base}/containers`}>
                    {containers.length} detected <Icon name="next" />
                  </Link>
                </dd>
              </div>
              <div>
                <dt>Domains</dt>
                <dd>
                  <Link to={`${base}/domains`}>
                    {routes.length} connected <Icon name="next" />
                  </Link>
                </dd>
              </div>
              <div>
                <dt>Deploy on push</dt>
                <dd>{project.auto_deploy ? "Enabled" : "Disabled"}</dd>
              </div>
              <div>
                <dt>Sleep when idle</dt>
                <dd>
                  {project.sleeping
                    ? "Sleeping"
                    : project.sleep_after
                      ? `After ${project.sleep_after} min`
                      : "Off"}
                </dd>
              </div>
            </dl>
          </div>
          <div className="aside-group">
            <h2>Settings</h2>
            <Link className="subtle-link" to={`${base}/overview/settings`}>
              Name, icon, deploy filters and sleep <Icon name="next" />
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}

const short = (release: { commit?: string; id: string }) =>
  release.commit?.slice(0, 7) || release.id.slice(0, 7);
const ago = (at: string) => formatAgo(new Date(at).getTime(), Date.now());
const tone = (status: string) =>
  ["running", "ready", "active"].includes(status)
    ? "ok"
    : ["failed", "error", "crashed"].includes(status)
      ? "error"
      : status === "sleeping"
        ? "sleep"
        : [
              "queued",
              "building",
              "testing",
              "starting",
              "pre_deploy",
              "activating",
            ].includes(status)
          ? "busy"
          : undefined;
const statusLabel = (status: string) =>
  status === "running"
    ? "Ready"
    : status
      ? status[0].toUpperCase() + status.slice(1).replaceAll("_", " ")
      : "Unknown";
const repoName = (url?: string) =>
  url
    ?.replace(/^https?:\/\/(www\.)?(github|gitlab)\.com\//, "")
    .replace(/\.git$/, "");
