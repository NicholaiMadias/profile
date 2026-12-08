import assert from "node:assert/strict";
import test from "node:test";
import { providerRequest, readModelText } from "../lib/tools/field-kit.js";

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

test("reads text from OpenAI-style and Gemini responses", () => {
  assert.equal(readModelText("openai", { choices: [{ message: { content: "Ready" } }] }), "Ready");
  assert.equal(readModelText("gemini", { candidates: [{ content: { parts: [{ text: "Ready" }] } }] }), "Ready");
  assert.throws(() => readModelText("openai", {}), /no text/);
});
