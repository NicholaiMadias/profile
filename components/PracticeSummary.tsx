"use client";
import { useProgress } from "./ProgressProvider";
import { GAME_IDS, totalXp } from "../lib/progress";

export function PracticeSummary() {
  const { progress, ready, persistent } = useProgress();
  return (
    <section className="progress-strip" aria-label="Practice progress">
      <div>
        <span className="eyebrow">YOUR JOURNEY</span>
        <strong>
          {ready ? totalXp(progress) : "—"}
          <small> / {GAME_IDS.length * 100} practice XP</small>
        </strong>
      </div>
      <div>
        <span>Bible Quiz best</span>
        <strong>
          {ready ? progress.best["bible-quiz"] : "—"}
          <small> / 100</small>
        </strong>
      </div>
      <div>
        <span>Quick Click best</span>
        <strong>
          {ready ? progress.best["quick-click"] : "—"}
          <small> / 100</small>
        </strong>
      </div>
      <div>
        <span>Certification Quiz best</span>
        <strong>
          {ready ? progress.best["cert-quiz"] : "—"}
          <small> / 100</small>
        </strong>
      </div>
      <p>
        {persistent
          ? "Saved on this browser. No account needed."
          : "Storage is unavailable. Progress lasts for this session."}{" "}
        Practice XP has no cash value.
      </p>
    </section>
  );
}
