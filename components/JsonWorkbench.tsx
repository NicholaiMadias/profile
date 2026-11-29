"use client";

import { useRef, useState } from "react";
import { MAX_JSON_LENGTH, transformJson } from "../lib/tools/json-workbench.js";
import styles from "./JsonWorkbench.module.css";

const example = '{"device":{"name":"Lab laptop","id":9007199254740993},"compliant":true,"tags":["demo","synthetic"]}';

export function JsonWorkbench() {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState(false);
  const result = useRef<HTMLTextAreaElement>(null);

  function edit(value: string) {
    setInput(value);
    setOutput("");
    setStatus("");
    setError(false);
  }

  function run(mode: "pretty" | "minify") {
    try {
      setOutput(transformJson(input, mode));
      setError(false);
      setStatus(mode === "pretty" ? "Valid JSON. Formatted." : "Valid JSON. Minified.");
    } catch (reason) {
      setOutput("");
      setError(true);
      setStatus(reason instanceof Error ? reason.message : "Couldn’t read the JSON.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(output);
      setStatus("Copied the output.");
    } catch {
      result.current?.focus();
      result.current?.select();
      setStatus("Output selected. Use your browser’s Copy command.");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "formatted.json";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className={styles.panel}>
      <p id="json-privacy" className="quiet">Nothing is sent or saved by this tool. Use sample or sanitized data, not keys, tokens, or personal records.</p>
      <div className={styles.editors}>
        <div>
          <label className="field-label" htmlFor="json-input">JSON input</label>
          <textarea
            id="json-input"
            rows={9}
            spellCheck={false}
            maxLength={MAX_JSON_LENGTH}
            value={input}
            onChange={(event) => edit(event.target.value)}
            placeholder='{"ready": true}'
            aria-describedby="json-privacy json-status"
            aria-invalid={error || undefined}
          />
          <p className="quiet">{input.length.toLocaleString("en-US")} / 100,000 characters</p>
        </div>
        <div>
          <label className="field-label" htmlFor="json-output">JSON output</label>
          <textarea id="json-output" rows={9} value={output} readOnly ref={result} spellCheck={false} />
        </div>
      </div>
      <div className={styles.actions}>
        <button type="button" className="button" onClick={() => run("pretty")}>Format JSON</button>
        <button type="button" className="text-button" onClick={() => run("minify")}>Minify</button>
        <button type="button" className="text-button" disabled={input === example} onClick={() => edit(example)}>Load example</button>
        <button type="button" className="text-button" onClick={() => edit("")} disabled={!input && !status}>Clear</button>
        <button type="button" className="text-button" disabled={!output} onClick={() => void copy()}>Copy output</button>
        <button type="button" className="text-button" disabled={!output} onClick={download}>Download JSON</button>
      </div>
      <p className={styles.status} id="json-status" role="status">{status}</p>
    </div>
  );
}
