"use client";

import { useEffect, useRef, useState } from "react";
import { reportArcadePoints } from "./ArcadePoints";
import { accuracyPercent, nextWord, SIGNAL_BANK, WORD_BANK } from "../lib/games/word-sprint.js";

const ROUND_SECONDS = 30;
const WARMUP_SECONDS = 15;
const SIGNAL_SECONDS = 45;
const PRACTICE_WORDS = 10;
type Mode = "warmup" | "sprint" | "practice" | "signal";

const MODE_COPY: Record<Mode, { seconds: number; label: string; bank: string[] }> = {
  warmup: { seconds: WARMUP_SECONDS, label: "15-second warm-up", bank: WORD_BANK },
  sprint: { seconds: ROUND_SECONDS, label: "30-second round", bank: WORD_BANK },
  practice: { seconds: 0, label: "Practice 10 words", bank: WORD_BANK },
  signal: { seconds: SIGNAL_SECONDS, label: "45-second Signal Drill", bank: SIGNAL_BANK },
};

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
    if (status !== "playing" || mode === "practice") return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((endTime.current - performance.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) setStatus("ended");
    }, 100);
    return () => window.clearInterval(timer);
  }, [status, mode]);

  useEffect(() => {
    if (status === "playing") inputRef.current?.focus();
    if (status === "ended") {
      resultHeading.current?.focus();
      reportArcadePoints("word-sprint", correct, MODE_COPY[mode].seconds * 1000 || 10_000);
    }
  }, [status, correct, mode]);

  function startRound(nextMode: Mode) {
    const settings = MODE_COPY[nextMode];
    setMode(nextMode);
    endTime.current = settings.seconds ? performance.now() + settings.seconds * 1000 : 0;
    setTarget(nextWord("", Math.random, settings.bank));
    setEntry("");
    setCorrect(0);
    setAttempted(0);
    setRemaining(settings.seconds);
    setFeedback("");
    setStatus("playing");
  }

  function submitWord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status !== "playing" || !entry.trim()) return;
    if (mode !== "practice" && performance.now() >= endTime.current) {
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
      setTarget(nextWord(target, Math.random, MODE_COPY[mode].bank));
      setEntry("");
    }
  }

  return (
    <div className="word-sprint-panel">
      {status === "idle" ? (
        <>
          <p>Warm up for 15 seconds, race the 30-second timer, practice ten words, or try Signal Drill: 45 seconds of longer words from the Matrix of Conscience.</p>
          <div className="actions">
            <button className="button secondary" onClick={() => startRound("warmup")}>15-second warm-up</button>
            <button className="button" onClick={() => startRound("sprint")}>30-second round</button>
            <button className="button secondary" onClick={() => startRound("practice")}>Practice 10 words</button>
            <button className="button secondary" onClick={() => startRound("signal")}>Signal Drill</button>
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
            <button className="button secondary" onClick={() => startRound(mode === "signal" ? "sprint" : "signal")}>
              {mode === "signal" ? "30-second round" : "Signal Drill"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="game-hud">
            <span>{correct} correct</span>
            {mode === "practice"
              ? <span>Word {attempted + 1} of {PRACTICE_WORDS}</span>
              : <span role="timer" aria-label="Seconds remaining">{remaining}s remaining</span>}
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
