"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    initArcadeStore?: () => void;
  }
}

export function ArcadeStoreLoader() {
  useEffect(() => {
    if (window.initArcadeStore) {
      window.initArcadeStore();
      return;
    }
    const existing = document.querySelector("script[data-arcade-store]");
    if (existing) {
      existing.addEventListener("load", () => window.initArcadeStore?.(), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "/arcade/store.js";
    script.dataset.arcadeStore = "1";
    document.body.appendChild(script);
  }, []);
  return null;
}
