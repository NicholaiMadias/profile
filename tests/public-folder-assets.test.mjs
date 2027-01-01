import assert from "node:assert/strict";
import { glob, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

function servedDirectoryUrl(file) {
  const relative = file.replaceAll("\\", "/").replace(/^public\//, "");
  if (relative === "index.html") return "http://site.invalid/";
  return `http://site.invalid/${relative.slice(0, -"/index.html".length)}`;
}

function localReferences(html) {
  return [...html.matchAll(/\s(?:href|src|poster|srcset)="([^"]+)"/g)].map((match) => match[1]);
}

test("public folder index pages keep the same asset URLs with or without a trailing slash", async () => {
  const mismatches = [];
  for await (const file of glob("public/**/index.html", { cwd: root })) {
    const normalized = file.replaceAll("\\", "/");
    if (normalized === "public/index.html") continue;
    const html = await readFile(new URL(encodeURI(normalized), root), "utf8");
    const withoutSlash = servedDirectoryUrl(normalized);
    const withSlash = `${withoutSlash}/`;
    for (const raw of localReferences(html)) {
      const value = raw.replaceAll("&amp;", "&");
      if (value.startsWith("#") || value.includes("${") || !URL.canParse(value, withoutSlash)) continue;
      const unsashed = new URL(value, withoutSlash);
      const slashed = new URL(value, withSlash);
      if (unsashed.origin !== "http://site.invalid") continue;
      if (unsashed.pathname !== slashed.pathname) {
        mismatches.push(
          `${normalized}: ${value} -> ${unsashed.pathname} at ${new URL(withoutSlash).pathname} vs ${slashed.pathname} at ${new URL(withSlash).pathname}`,
        );
      }
    }
  }
  assert.deepEqual(mismatches, []);
});

test("admin-router assets stay under /admin-router when the page is served without a trailing slash", async () => {
  const html = await readFile(new URL("public/admin-router/index.html", root), "utf8");
  const page = "http://site.invalid/admin-router";
  const resolved = localReferences(html)
    .map((value) => new URL(value, page))
    .filter((url) => url.origin === "http://site.invalid")
    .map((url) => url.pathname);
  for (const asset of [
    "/admin-router/content-main.js",
    "/admin-router/spa-router.js",
    "/admin-router/test-bench.js",
    "/admin-router/manifest.json",
    "/admin-router/background.js",
    "/admin-router/example.js",
  ]) {
    assert.ok(resolved.includes(asset), `missing ${asset} from ${resolved.join(", ")}`);
  }
});
