import assert from "node:assert/strict";
import test from "node:test";
import { fieldPrompt, providerRequest, readModelText } from "../lib/tools/field-kit.js";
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

test("reads text from OpenAI-style and Gemini responses", () => {
  assert.equal(readModelText("openai", { choices: [{ message: { content: "Ready" } }] }), "Ready");
  assert.equal(readModelText("gemini", { candidates: [{ content: { parts: [{ text: "Ready" }] } }] }), "Ready");
  assert.throws(() => readModelText("openai", {}), /no text/);
});
