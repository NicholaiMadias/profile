import assert from "node:assert/strict";
import test from "node:test";
import { articles, topics, findArticles } from "../lib/blog-index.js";

test("article browsing covers each unique canonical article", () => {
  assert.equal(new Set(articles.map(article => article.slug)).size, articles.length);
  assert.equal(findArticles("", "").length, articles.length);
  assert.equal(topics.length, 4);
});

test("the December 2026 consolidation essay is discoverable under cloud tools", () => {
  assert.deepEqual(
    findArticles("consolidating repositories", "Cloud & developer tools").map(a => a.slug),
    ["consolidating-repos-for-ai-assisted-work"],
  );
});

test("the December 30 requirements ceilings article is discoverable under cloud tools", () => {
  assert.deepEqual(
    findArticles("ceilings requirements", "Cloud & developer tools").map(a => a.slug),
    ["ceilings-in-requirements-txt"],
  );
});

test("article search combines case-insensitive words with topic filters", () => {
  assert.deepEqual(findArticles("  intune  hardening ", "Security & privacy").map(a => a.slug), ["windows-11-intune-cis-powershell-hardening"]);
  assert.deepEqual(findArticles("Intune", "Research & stories"), []);
  assert.deepEqual(findArticles("python hybrid", "Endpoint engineering").map(a => a.slug), ["hybrid-endpoint-automation"]);
  assert.equal(findArticles("CYBERPUNK", "").at(0)?.slug, "matrix-of-conscience");
});
