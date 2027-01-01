"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    NicholaiArcade?: {
      report: (payload: { game: string; score: number; durationMs: number }) => Promise<unknown>;
    };
  }
}

export function reportArcadePoints(game: string, score: number, durationMs: number) {
  if (typeof window === "undefined") return;
  const send = () => window.NicholaiArcade?.report({ game, score, durationMs });
  if (window.NicholaiArcade) {
    void send();
    return;
  }
  const existing = document.querySelector("script[data-arcade-points]");
  if (existing) {
    existing.addEventListener("load", () => void send(), { once: true });
    return;
  }
  const script = document.createElement("script");
  script.src = "/arcade/points.js";
  script.dataset.arcadePoints = "1";
  script.addEventListener("load", () => void send(), { once: true });
  document.head.appendChild(script);
}

export function ArcadePointsLoader() {
  useEffect(() => {
    if (document.querySelector("script[data-arcade-points]")) return;
    const script = document.createElement("script");
    script.src = "/arcade/points.js";
    script.dataset.arcadePoints = "1";
    document.head.appendChild(script);
  }, []);
  return null;
}
