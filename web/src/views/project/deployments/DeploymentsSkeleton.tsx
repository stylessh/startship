import { Skeleton } from "../../../components/Skeleton";
import "../../../ds/styles/index.css";
import "./deployments.css";

/** Loading state shaped like the deployments page: widgets, history, detail. */
export function DeploymentsSkeleton() {
  return (
    <div
      className="ds-root deploy-page"
      role="status"
      aria-label="Loading deployment history"
    >
      <div className="deploy-stats" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="ds-widget">
            <Skeleton width="6rem" />
            <Skeleton width="3rem" height="1.25rem" />
            <Skeleton height="1.5rem" />
          </div>
        ))}
      </div>
      <div className="deploy-layout" aria-hidden="true">
        <div className="ds-card deploy-history">
          <div className="ds-card-header">
            <Skeleton width="4rem" />
          </div>
          <div className="deploy-history-list">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="deploy-history-row">
                <span className="deploy-history-line">
                  <Skeleton width="4.5rem" />
                  <span className="deploy-history-time">
                    <Skeleton width="2.5rem" />
                  </span>
                </span>
                <span className="deploy-history-meta">
                  <Skeleton width="8rem" />
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="ds-card deploy-detail">
          <div className="ds-card-header">
            <Skeleton width="9rem" />
          </div>
          <div className="ds-card-body deploy-skeleton-props">
            {[0, 1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton width="4rem" />
                <Skeleton width="6rem" />
              </div>
            ))}
          </div>
          <div className="deploy-skeleton-log">
            {[70, 45, 85, 60, 75, 40].map((w, i) => (
              <Skeleton key={i} width={`${w}%`} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
