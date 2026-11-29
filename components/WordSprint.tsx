"use client";

import { useEffect, useRef, useState } from "react";
import { accuracyPercent, nextWord } from "../lib/games/word-sprint.js";

const ROUND_SECONDS = 30;
const PRACTICE_WORDS = 10;
type Mode = "sprint" | "practice";

export function WordSprint() {
  const [status, setStatus] = useState<"idle" | "playing" | "ended">("idle");
  const [mode, setMode] = useState<Mode>("sprint");
  const [target, setTarget] = useState("");
  const [entry, setEntry] = useState("");
  const [correct, setCorrect] = useState(0);
  const [attempted, setAttempted] = useState(0);
  const [remaining, setRemaining] = useState(ROUND_SECONDS);
  const [feedback, setFeedback] = useState("");
  const endTime = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status !== "playing" || mode !== "sprint") return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((endTime.current - performance.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) setStatus("ended");
    }, 100);
    return () => window.clearInterval(timer);
  }, [status, mode]);

  useEffect(() => {
    if (status === "playing") inputRef.current?.focus();
    if (status === "ended") resultHeading.current?.focus();
  }, [status]);

  function startRound(nextMode: Mode) {
    setMode(nextMode);
    endTime.current = nextMode === "sprint" ? performance.now() + ROUND_SECONDS * 1000 : 0;
    setTarget(nextWord(""));
    setEntry("");
    setCorrect(0);
    setAttempted(0);
    setRemaining(ROUND_SECONDS);
    setFeedback("");
    setStatus("playing");
  }

  function submitWord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "playing" || !entry.trim()) return;
    if (mode === "sprint" && performance.now() >= endTime.current) {
      setRemaining(0);
      setStatus("ended");
      return;
    }

    const isCorrect = entry.trim().toLowerCase() === target;
    setAttempted((count) => count + 1);
    if (isCorrect) setCorrect((count) => count + 1);
    setFeedback(isCorrect ? "Correct!" : `Not quite — the word was “${target}”.`);
    if (mode === "practice" && attempted + 1 === PRACTICE_WORDS) {
      setStatus("ended");
    } else {
      setTarget(nextWord(target));
      setEntry("");
    }
  }

  return (
    <div className="word-sprint-panel">
      {status === "idle" ? (
        <>
          <p>Race the 30-second timer or practice with ten words at your own pace.</p>
          <div className="actions">
            <button className="button" onClick={() => startRound("sprint")}>Start a 30-second round</button>
            <button className="button secondary" onClick={() => startRound("practice")}>Practice 10 words</button>
          </div>
        </>
      ) : status === "ended" ? (
        <>
          <p className="eyebrow">ROUND COMPLETE</p>
          <h3 ref={resultHeading} tabIndex={-1}>Typing results</h3>
          <p className="word-sprint-score">
            {correct} correct · {accuracyPercent(correct, attempted)}% accuracy
          </p>
          <div className="actions">
            <button className="button" onClick={() => startRound(mode)}>Play again</button>
            <button className="button secondary" onClick={() => startRound(mode === "sprint" ? "practice" : "sprint")}>
              {mode === "sprint" ? "Practice 10 words" : "Start a 30-second round"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="game-hud">
            <span>{correct} correct</span>
            {mode === "sprint"
              ? <span role="timer" aria-label="Seconds remaining">{remaining}s remaining</span>
              : <span>Word {attempted + 1} of {PRACTICE_WORDS}</span>}
          </div>
          <p className="word-sprint-target" aria-live="polite">{target}</p>
          <form className="word-sprint-form" onSubmit={submitWord}>
            <label className="field-label" htmlFor="word-sprint-entry">Type the word above</label>
            <input
              id="word-sprint-entry"
              ref={inputRef}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={entry}
              onChange={(event) => setEntry(event.target.value)}
            />
            <button className="button" type="submit">Submit word</button>
          </form>
          <p className="word-sprint-feedback" role="status" aria-live="polite">{feedback || " "}</p>
        </>
      )}
    </div>
  );
}
