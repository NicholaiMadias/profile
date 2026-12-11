import assert from "node:assert/strict";
import test from "node:test";
import { CONSENT_STORAGE_KEY, fieldPrompt, providerRequest, readConsent, readModelText, writeConsent } from "../lib/tools/field-kit.js";
import { transformJson } from "../lib/tools/json-workbench.js";

const key = "sk-test-key-value";

test("provider requests keep the key out of the URL and body", () => {
  for (const id of ["openai", "gemini", "xai"]) {
    const request = providerRequest(id, key, "", "Explain this sample.");
    assert.equal(request.url.includes(key), false);
    assert.equal(JSON.stringify(request.body).includes(key), false);
    assert.ok(request.host);
  }
  const gemini = providerRequest("gemini", key, "gemini-2.0-flash", "Count the words.");
  assert.equal(gemini.headers["x-goog-api-key"], key);
  const openai = providerRequest("openai", key, "gpt-4o-mini", "Count the words.");
  assert.equal(openai.headers.Authorization, `Bearer ${key}`);
});

test("an empty text box is rejected before a provider prompt is built", () => {
  assert.throws(() => fieldPrompt("   "), /Add text before sending/);
  const prompt = fieldPrompt("Count the words.");
  assert.equal(prompt.includes("Count the words."), true);
  assert.equal(providerRequest("openai", key, "gpt-4o-mini", prompt).body.messages[0].content.includes(key), false);
});

test("formatting does not replace a source that minify must still accept", () => {
  const source = `[${"0,".repeat(24999)}0]`;
  assert.ok(source.length <= 100000);
  const formatted = transformJson(source, "pretty");
  assert.ok(formatted.length > 100000);
  assert.equal(transformJson(source, "minify"), source.replaceAll(" ", ""));
});

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    dump: () => Object.fromEntries(data),
  };
}

test("provider consent is remembered once and never stores a key", () => {
  const storage = memoryStorage({
    [CONSENT_STORAGE_KEY]: JSON.stringify({ openai: true, apiKey: "sk-should-not-survive", gemini: "yes" }),
  });
  assert.deepEqual(readConsent(storage), { openai: true, gemini: false, xai: false });
  const saved = writeConsent(storage, "gemini", true);
  assert.deepEqual(saved, { openai: true, gemini: true, xai: false });
  const raw = storage.dump()[CONSENT_STORAGE_KEY];
  assert.equal(raw.includes("sk-"), false);
  assert.equal(raw.includes("apiKey"), false);
  assert.deepEqual(readConsent(storage), saved);
  assert.equal(writeConsent(storage, "gemini", false).gemini, false);
  assert.equal(readConsent(memoryStorage()).openai, false);
});

test("reads text from OpenAI-style and Gemini responses", () => {
  assert.equal(readModelText("openai", { choices: [{ message: { content: "Ready" } }] }), "Ready");
  assert.equal(readModelText("gemini", { candidates: [{ content: { parts: [{ text: "Ready" }] } }] }), "Ready");
  assert.throws(() => readModelText("openai", {}), /no text/);
});
