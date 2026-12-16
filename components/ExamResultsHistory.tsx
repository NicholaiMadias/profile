"use client";

import { useEffect, useState } from "react";
import {
  browserStorage,
  clearExamResults,
  readExamResults,
  saveExamResult,
  type ExamId,
  type ExamResult,
} from "../lib/exam-results";
import styles from "./ExamResultSave.module.css";

const EXAM_NAMES: Record<ExamId, string> = { arf: "ARF", rcfe: "RCFE" };

// Attempt ids already written, so a remount (React Strict Mode) does not save twice.
const savedAttempts = new Set<string>();
const attemptMessages = new Map<string, string>();

// score is null on the start screen, and the finished attempt's score on the result screen.
export default function ExamResultsHistory({ exam, score, attemptId }: { exam: ExamId; score: number | null; attemptId?: number }) {
  const [results, setResults] = useState<ExamResult[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const storage = browserStorage();
    if (score === null || attemptId === undefined) {
      setMessage("");
      setResults(readExamResults(storage, exam) ?? []);
      return;
    }
    const key = exam + ":" + attemptId;
    if (savedAttempts.has(key)) {
      setResults(readExamResults(storage, exam) ?? []);
      setMessage(attemptMessages.get(key) ?? "");
      return;
    }
    savedAttempts.add(key);
    const outcome = saveExamResult(storage, exam, score);
    const text = outcome.saved
      ? "Result saved in this browser on this device."
      : "This result could not be saved in this browser. Please keep this page open or take a screenshot of your result.";
    attemptMessages.set(key, text);
    setResults(outcome.results);
    setMessage(text);
  }, [exam, score, attemptId]);

  function clear() {
    if (!window.confirm("Clear saved " + EXAM_NAMES[exam] + " results from this browser?")) return;
    if (clearExamResults(browserStorage(), exam)) {
      setResults([]);
      setMessage("Saved results cleared from this browser.");
    } else {
      setMessage("Saved results could not be cleared from this browser.");
    }
  }

  const name = EXAM_NAMES[exam];
  return (
    <section className={styles.save} aria-label={name + " results saved in this browser"}>
      <h3>Saved {name} results</h3>
      <p>Results are saved only in this browser on this device. No account is needed, and nothing is uploaded.</p>
      {score !== null && <p role="status" aria-live="polite">{message}</p>}
      {results.length > 0 ? (
        <>
          <ul>
            {results.map((row, i) => (
              <li key={row.completedAt + "-" + i}>
                {new Date(row.completedAt).toLocaleDateString()} · {row.score} / {row.total}
              </li>
            ))}
          </ul>
          <button type="button" onClick={clear}>Clear saved results</button>
        </>
      ) : (
        <p>No saved {name} results in this browser yet.</p>
      )}
      {score === null && message && <p role="status" aria-live="polite">{message}</p>}
    </section>
  );
}
