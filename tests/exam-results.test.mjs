import test from "node:test";
import assert from "node:assert/strict";
import {
  clearExamResults,
  examResultsKey,
  parseExamResults,
  readExamResults,
  saveExamResult,
} from "../lib/exam-results.ts";

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  };
}

test("a saved result keeps exam, score, total and completedAt and reads back newest first", () => {
  const storage = memoryStorage();
  assert.equal(saveExamResult(storage, "arf", 60, "2026-12-15T10:00:00.000Z").saved, true);
  const second = saveExamResult(storage, "rcfe", 80, "2026-12-16T10:00:00.000Z");
  assert.equal(second.saved, true);
  saveExamResult(storage, "arf", 70, "2026-12-16T11:00:00.000Z");
  assert.deepEqual(readExamResults(storage, "arf"), [
    { exam: "arf", score: 70, total: 75, completedAt: "2026-12-16T11:00:00.000Z" },
    { exam: "arf", score: 60, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
  ]);
  assert.deepEqual(readExamResults(storage, "rcfe"), [
    { exam: "rcfe", score: 80, total: 100, completedAt: "2026-12-16T10:00:00.000Z" },
  ]);
});

test("corrupt or unexpected stored data is ignored", () => {
  assert.deepEqual(parseExamResults("{not json", "arf"), []);
  assert.deepEqual(parseExamResults('{"exam":"arf"}', "arf"), []);
  assert.deepEqual(parseExamResults("null", "arf"), []);
  const mixed = JSON.stringify([
    { exam: "arf", score: 50, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "rcfe", score: 50, total: 100, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "arf", score: 76, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "arf", score: 12.5, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "arf", score: -1, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "arf", score: 10, total: 100, completedAt: "2026-12-15T10:00:00.000Z" },
    { exam: "arf", score: 10, total: 75, completedAt: "yesterday" },
    { exam: "arf", score: "10", total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
    null,
    "text",
  ]);
  assert.deepEqual(parseExamResults(mixed, "arf"), [
    { exam: "arf", score: 50, total: 75, completedAt: "2026-12-15T10:00:00.000Z" },
  ]);
  const storage = memoryStorage({ [examResultsKey("arf")]: mixed });
  const outcome = saveExamResult(storage, "arf", 40, "2026-12-16T10:00:00.000Z");
  assert.equal(outcome.saved, true);
  assert.deepEqual(outcome.results.map((r) => r.score), [40, 50]);
});

test("unavailable or full storage never reports a save", () => {
  assert.deepEqual(saveExamResult(null, "rcfe", 70), { saved: false, results: [] });
  assert.equal(readExamResults(null, "rcfe"), null);
  const blocked = {
    getItem() { throw new Error("SecurityError"); },
    setItem() { throw new Error("SecurityError"); },
    removeItem() { throw new Error("SecurityError"); },
  };
  assert.equal(readExamResults(blocked, "rcfe"), null);
  assert.equal(saveExamResult(blocked, "rcfe", 70).saved, false);
  assert.equal(clearExamResults(blocked, "rcfe"), false);

  const base = memoryStorage();
  saveExamResult(base, "arf", 55, "2026-12-15T10:00:00.000Z");
  const full = { ...base, setItem() { throw new Error("QuotaExceededError"); } };
  const outcome = saveExamResult(full, "arf", 60, "2026-12-16T10:00:00.000Z");
  assert.equal(outcome.saved, false);
  assert.deepEqual(outcome.results.map((r) => r.score), [55]);
  assert.deepEqual(readExamResults(base, "arf").map((r) => r.score), [55]);

  const silent = { ...memoryStorage(), setItem() {} };
  assert.equal(saveExamResult(silent, "arf", 60).saved, false);
});

test("invalid scores are not saved", () => {
  const storage = memoryStorage();
  for (const score of [-1, 76, 1.5, Number.NaN]) {
    assert.equal(saveExamResult(storage, "arf", score).saved, false);
  }
  assert.equal(storage.data.size, 0);
});

test("clearing removes only that exam's saved results", () => {
  const storage = memoryStorage();
  saveExamResult(storage, "arf", 55, "2026-12-15T10:00:00.000Z");
  saveExamResult(storage, "rcfe", 75, "2026-12-15T10:00:00.000Z");
  assert.equal(clearExamResults(storage, "arf"), true);
  assert.deepEqual(readExamResults(storage, "arf"), []);
  assert.equal(readExamResults(storage, "rcfe").length, 1);
});

test("history is bounded to the newest saved results", () => {
  const storage = memoryStorage();
  for (let i = 0; i < 55; i++) {
    const stamp = new Date(Date.UTC(2026, 9, 1, 0, i)).toISOString();
    saveExamResult(storage, "rcfe", i, stamp);
  }
  const rows = readExamResults(storage, "rcfe");
  assert.equal(rows.length, 50);
  assert.equal(rows[0].score, 54);
  assert.equal(rows.at(-1).score, 5);
});
