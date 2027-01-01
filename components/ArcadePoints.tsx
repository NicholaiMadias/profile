"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    NicholaiArcade?: {
      report: (payload: {
        game: string;
        score: number;
        durationMs: number;
        detail?: string;
        progress?: number;
        eventId?: string;
      }) => Promise<unknown>;
    };
  }
}

export function reportArcadePoints(
  game: string,
  score: number,
  durationMs: number,
  extra: { detail?: string; progress?: number; eventId?: string } = {},
) {
  if (typeof window === "undefined") return;
  const send = () => window.NicholaiArcade?.report({ game, score, durationMs, ...extra });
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
