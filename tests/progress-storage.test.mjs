import test from "node:test";
import assert from "node:assert/strict";
import { emptyProgress, mergeProgress, recordAttempt, totalXp } from "../lib/progress.ts";

test("readable stale storage cannot erase session scores after a failed write", () => {
  const stored = recordAttempt(emptyProgress(), "bible-quiz", 2, "old");
  const unsaved = recordAttempt(stored, "quick-click", 18, "unsaved");
  const next = recordAttempt(mergeProgress(unsaved, stored), "bible-quiz", 8, "new");
  assert.equal(totalXp(next), 170);
  assert.ok(next.recentAttempts.includes("unsaved"));
  assert.equal(recordAttempt(next, "quick-click", 20, "unsaved"), next);
});

test("merging another tab preserves both best scores and bounds deduplicated history", () => {
  let session = emptyProgress(), stored = emptyProgress();
  for (let i = 0; i < 60; i++) {
    session = recordAttempt(session, "bible-quiz", 9, `session-${i}`);
    stored = recordAttempt(stored, "quick-click", 20, `stored-${i}`);
  }
  const merged = mergeProgress(session, stored);
  assert.equal(totalXp(merged), 190);
  assert.equal(merged.recentAttempts.length, 50);
  assert.equal(new Set(merged.recentAttempts).size, 50);
  assert.deepEqual(mergeProgress(merged, merged), merged);
});


test("certification practice awards ten points per correct answer without double scaling", () => {
  for (const correct of [0, 1, 2, 5, 8, 10]) {
    const result = recordAttempt(emptyProgress(), "cert-quiz", correct, `cert-${correct}`);
    assert.equal(result.best["cert-quiz"], correct * 10);
  }
});
