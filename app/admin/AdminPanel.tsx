"use client";

import { useState } from "react";
import { COMMANDS, MODES, PUBLIC_ROUTES, plan } from "./panel-data.mjs";
import styles from "./admin.module.css";

type Mode = keyof typeof MODES;
type OS = keyof typeof COMMANDS;
type Check = { label: string; ok: boolean };

export function AdminPanel() {
  const [mode, setMode] = useState<Mode>("team");
  const [remaining, setRemaining] = useState(50);
  const [os, setOS] = useState<OS>("windows");
  const [snippet, setSnippet] = useState<"setup" | "check">("setup");
  const [copyStatus, setCopyStatus] = useState("");
  const [results, setResults] = useState<Check[]>([]);
  const [checking, setChecking] = useState(false);
  const routing = plan(mode, remaining);
  const command = COMMANDS[os][snippet];

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopyStatus("Copied.");
    } catch {
      setCopyStatus(
        "Clipboard unavailable. Select the text and copy it manually.",
      );
    }
  }

  async function checkPublicRoutes() {
    setChecking(true);
    setResults([]);
    try {
      setResults(
        await Promise.all(
          PUBLIC_ROUTES.map(async ({ name, path }) => {
            try {
              const response = await fetch(path, {
                method: "HEAD",
                cache: "no-store",
                credentials: "omit",
                redirect: "error",
                signal: AbortSignal.timeout(8000),
              });
              return {
                label: `${name}: HTTP ${response.status}`,
                ok: response.ok,
              };
            } catch {
              return { label: `${name}: could not confirm`, ok: false };
            }
          }),
        ),
      );
    } finally {
      setChecking(false);
    }
  }

  return (
    <>
      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="routing-title">
          <p className={styles.eyebrow}>01 / Model routing</p>
          <h2 id="routing-title">Routing preview</h2>
          <label className={styles.field}>
            Workflow
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as Mode)}
            >
              {Object.entries(MODES).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Weekly quota remaining · {remaining}%
            <input
              type="range"
              min="0"
              max="100"
              value={remaining}
              disabled={mode !== "team"}
              onChange={(e) => setRemaining(Number(e.target.value))}
            />
          </label>
          <div aria-live="polite">
            <p>{routing.detail}</p>
            {routing.mix.length > 0 && (
              <ul className={styles.mix} aria-label="Target distribution">
                {routing.mix.map(([lane, percent]) => (
                  <li key={lane}>
                    <span>{lane}</span>
                    <meter
                      min={0}
                      max={100}
                      value={Number(percent)}
                      aria-label={String(lane)}
                    />
                    <strong>{percent}%</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className={styles.note}>
            Preview only. The quota is entered manually. Paid routes above 50%
            require configured models, available budget, and consent in the
            local app.
          </p>
        </section>
        <section className={styles.card} aria-labelledby="cli-title">
          <p className={styles.eyebrow}>02 / Local console</p>
          <h2 id="cli-title">CLI display</h2>
          <div className={styles.fieldGrid}>
            <label className={styles.field}>
              Shell
              <select
                value={os}
                onChange={(e) => {
                  setOS(e.target.value as OS);
                  setCopyStatus("");
                }}
              >
                <option value="windows">PowerShell</option>
                <option value="unix">macOS / Linux</option>
              </select>
            </label>
            <label className={styles.field}>
              Command
              <select
                value={snippet}
                onChange={(e) => {
                  setSnippet(e.target.value as typeof snippet);
                  setCopyStatus("");
                }}
              >
                <option value="setup">Start Nexus with LM Studio</option>
                <option value="check">Benchmark saved-check replay</option>
              </select>
            </label>
          </div>
          <div className={styles.terminal}>
            <div className={styles.terminalBar}>
              <span>{os === "windows" ? "PowerShell" : "Shell"}</span>
              <span>Copy only</span>
            </div>
            <pre tabIndex={0} aria-label="Command to copy">
              <code>{command}</code>
            </pre>
          </div>
          <button className={styles.button} type="button" onClick={copy}>
            Copy command
          </button>
          <p className={styles.status} role="status">
            {copyStatus}
          </p>
          <p className={styles.note}>
            Run this in the extracted Nexus v0.3.1 folder. For setup, start the
            LM Studio server on port 1234 and replace the model ID. Then open{" "}
            <code>127.0.0.1:8766</code> on that computer.
          </p>
        </section>
      </div>
      <section className={styles.card} aria-labelledby="checks-title">
        <p className={styles.eyebrow}>03 / Public pages</p>
        <h2 id="checks-title">Page availability</h2>
        <p>
          Check three public routes from this browser. This does not check the
          local runtime or private integrations.
        </p>
        <button
          className={styles.button}
          type="button"
          disabled={checking}
          onClick={checkPublicRoutes}
        >
          Check public routes
        </button>
        <div aria-live="polite">
          {checking && <p>Checking…</p>}
          {results.length > 0 && (
            <ul className={styles.checks}>
              {results.map(({ label, ok }) => (
                <li key={label}>
                  <strong>{ok ? "Reachable" : "Unconfirmed"}:</strong> {label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
