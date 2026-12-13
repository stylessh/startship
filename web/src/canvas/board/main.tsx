import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Board } from "./Board";
import { frames, frameUrl } from "../registry";
import "./board.css";

// Exposed for tooling (snapshot script, pixel-diff tools in other threads).
Object.assign(window, {
  __canvasFrames: frames.map((f) => ({
    key: f.key,
    feature: f.feature,
    flow: f.flow,
    title: f.title,
    width: f.width,
    height: f.height,
    url: frameUrl(f),
  })),
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Board />
  </StrictMode>,
);
