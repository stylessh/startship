import { useEffect, useState } from "react";
import "../../ds/styles/index.css";
import "./design.css";
import { SegmentedControl, TooltipProvider } from "../../ds";
import { setThemePreference, useAppliedTheme } from "../../lib/theme";
import { Icon } from "../../components/Icon";
import { DeploymentSlice } from "./DeploymentSlice";
import { GalleryPage } from "./Gallery";
import { PrimitivesPage } from "./Primitives";
import type { SliceState } from "./mock";

type View = "deployment" | "components" | "tokens" | "primitives";

function readLocation(): { view: View; state: SliceState; chrome: boolean } {
  const [, , segment] = window.location.pathname.split("/");
  const params = new URLSearchParams(window.location.search);
  const view = (
    ["components", "tokens", "primitives"].includes(segment)
      ? segment
      : "deployment"
  ) as View;
  const state = (
    ["building", "error"].includes(params.get("state") ?? "")
      ? params.get("state")
      : "ready"
  ) as SliceState;
  return { view, state, chrome: params.get("chrome") !== "0" };
}

/**
 * Standalone design-system preview at /design (no session or API needed).
 *   /design?state=ready|building|error   deployment page slice
 *   /design/components                   component gallery
 *   /design/tokens                       tokens
 *   /design/primitives                   every primitive, tagged for parity checks
 * Add ?theme=light|dark to force a mode and ?chrome=0 to hide the switcher
 * (for screenshots, pixel diffs and the canvas).
 */
export default function DesignApp() {
  const [loc, setLoc] = useState(readLocation);
  const theme = useAppliedTheme();
  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get("theme");
    if (forced === "light" || forced === "dark")
      document.documentElement.dataset.theme = forced;
    const onPop = () => setLoc(readLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  function go(view: View, state = loc.state) {
    const path = view === "deployment" ? "/design" : `/design/${view}`;
    const search =
      view === "deployment" && state !== "ready" ? `?state=${state}` : "";
    window.history.pushState(null, "", path + search);
    setLoc({ ...loc, view, state });
  }
  return (
    <TooltipProvider delay={400}>
      {loc.view === "deployment" ? (
        <DeploymentSlice state={loc.state} />
      ) : loc.view === "primitives" ? (
        <PrimitivesPage />
      ) : (
        <GalleryPage tokens={loc.view === "tokens"} />
      )}
      {loc.chrome && (
        <div className="design-switcher ds-root">
          <SegmentedControl
            aria-label="Page"
            value={loc.view}
            onValueChange={(v) => go(v)}
            items={[
              { value: "deployment", label: "Deployment" },
              { value: "components", label: "Components" },
              { value: "tokens", label: "Tokens" },
            ]}
          />
          {loc.view === "deployment" && (
            <SegmentedControl
              aria-label="State"
              value={loc.state}
              onValueChange={(s) => go("deployment", s)}
              items={[
                { value: "ready", label: "Ready" },
                { value: "building", label: "Building" },
                { value: "error", label: "Error" },
              ]}
            />
          )}
          <SegmentedControl
            aria-label="Theme"
            value={theme}
            onValueChange={(t) => setThemePreference(t as "light" | "dark")}
            items={[
              {
                value: "light",
                icon: <Icon name="sun" />,
                "aria-label": "Light",
              },
              {
                value: "dark",
                icon: <Icon name="moon" />,
                "aria-label": "Dark",
              },
            ]}
          />
        </div>
      )}
    </TooltipProvider>
  );
}
