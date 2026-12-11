"use client";

import { useEffect, useMemo, useState } from "react";
import { transformJson } from "../lib/tools/json-workbench.js";
import { analyzeText } from "../lib/tools/text-stats.js";
import { fieldPrompt, listProviders, providerRequest, readConsent, readModelText, writeConsent } from "../lib/tools/field-kit.js";

const providers = listProviders();

export function FieldKit() {
  const [text, setText] = useState("");
  const [jsonOutput, setJsonOutput] = useState("");
  const [provider, setProvider] = useState(providers[0].id);
  const [model, setModel] = useState(providers[0].model);
  const [key, setKey] = useState("");
  const [allowSend, setAllowSend] = useState(false);
  const [consent, setConsent] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState("Nothing has been sent.");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const stats = useMemo(() => analyzeText(text), [text]);
  const selected = providers.find((item) => item.id === provider) ?? providers[0];

  useEffect(() => {
    setConsent(readConsent(window.localStorage));
  }, []);

  useEffect(() => {
    setAllowSend(consent[provider] === true);
  }, [consent, provider]);

  function chooseProvider(id: string) {
    const next = providers.find((item) => item.id === id) ?? providers[0];
    setProvider(next.id);
    setModel(next.model);
    setKey("");
  }

  function setProviderConsent(allowed: boolean) {
    const next = writeConsent(window.localStorage, provider, allowed);
    setConsent(next);
  }

  function editText(value: string) {
    setText(value);
    setJsonOutput("");
  }

  function formatJson(mode: "pretty" | "minify") {
    try {
      // Keep the source in the text box. Formatted JSON can be longer than the
      // 100,000-character input limit, so writing it back would block Minify.
      setJsonOutput(transformJson(text, mode));
      setStatus(mode === "pretty" ? "Formatted JSON is in the result box. The source is unchanged." : "Minified JSON is in the result box. The source is unchanged.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not read that as JSON.");
    }
  }

  async function askProvider() {
    setAnswer("");
    let request;
    try {
      if (!allowSend) throw new Error("Check the permission box before sending anything.");
      request = providerRequest(provider, key, model, fieldPrompt(text));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not prepare the request.");
      return;
    }
    setBusy(true);
    setStatus(`Sending the text box to ${request.host}. The key stays in this browser.`);
    try {
      const headers: Record<string, string> = {};
      for (const [name, value] of Object.entries(request.headers)) {
        if (typeof value === "string") headers[name] = value;
      }
      const response = await fetch(request.url, {
        method: "POST",
        headers,
        body: JSON.stringify(request.body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = typeof payload?.error?.message === "string" ? payload.error.message : `The provider returned ${response.status}.`;
        throw new Error(detail.replaceAll(key, "[key]"));
      }
      setAnswer(readModelText(provider, payload));
      setStatus(`Reply received from ${request.host}.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The request failed.";
      setStatus(message.replaceAll(key, "[key]"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field-kit">
      <label className="field-label" htmlFor="field-kit-text">Notes, draft, or JSON</label>
      <textarea
        id="field-kit-text"
        value={text}
        onChange={(event) => editText(event.target.value)}
        rows={10}
        maxLength={100000}
        spellCheck={false}
        placeholder="Paste a note or a sample JSON object."
      />
      <dl className="text-study-stats" aria-live="polite">
        <div><dt>Words</dt><dd>{stats.wordCount}</dd></div>
        <div><dt>Characters</dt><dd>{stats.characterCount}</dd></div>
        <div><dt>Sentences</dt><dd>{stats.sentenceCount}</dd></div>
        <div><dt>Reading time</dt><dd>{stats.readingMinutes} min</dd></div>
      </dl>
      <div className="actions">
        <button className="button" type="button" onClick={() => formatJson("pretty")}>Format JSON</button>
        <button className="button secondary" type="button" onClick={() => formatJson("minify")}>Minify JSON</button>
      </div>
      {jsonOutput ? (
        <>
          <label className="field-label" htmlFor="field-kit-json">JSON result</label>
          <textarea id="field-kit-json" readOnly value={jsonOutput} rows={8} spellCheck={false} />
        </>
      ) : null}

      <h2>Ask your own model</h2>
      <p>This page does not click, type, or read other browser tabs. Permission to contact a provider is asked the first time and remembered in this browser. The API key stays in this page’s memory only: it is not saved, and it is not sent to nicholai.online.</p>
      <label className="field-label" htmlFor="field-kit-provider">Provider</label>
      <select id="field-kit-provider" value={provider} onChange={(event) => chooseProvider(event.target.value)}>
        {providers.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>
      <label className="field-label" htmlFor="field-kit-model">Model</label>
      <input id="field-kit-model" value={model} onChange={(event) => setModel(event.target.value)} autoComplete="off" />
      <label className="field-label" htmlFor="field-kit-key">{selected.label} API key</label>
      <input id="field-kit-key" type="password" value={key} onChange={(event) => setKey(event.target.value)} autoComplete="off" />
      <label className="field-label" htmlFor="field-kit-allow">
        <input id="field-kit-allow" type="checkbox" checked={allowSend} onChange={(event) => setProviderConsent(event.target.checked)} />
        {" "}I allow this page to send the text box to {selected.host}
      </label>
      <div className="actions">
        <button className="button" type="button" disabled={busy} onClick={() => void askProvider()}>
          {busy ? "Sending…" : `Send to ${selected.host}`}
        </button>
        <button className="button secondary" type="button" onClick={() => { setKey(""); setStatus("Key cleared from this page. It was not saved."); }}>
          Clear key
        </button>
        <button className="button secondary" type="button" onClick={() => { setProviderConsent(false); setStatus(`Permission for ${selected.label} was revoked in this browser.`); }}>
          Revoke permission
        </button>
      </div>
      <p role="status">{status}</p>
      {answer ? <pre className="tools-code" tabIndex={0}><code>{answer}</code></pre> : null}
    </div>
  );
}
