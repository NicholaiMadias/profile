import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sitemap from "../app/sitemap.ts";

test("the sitemap lists public routes once and skips private entry points", async () => {
  const urls = sitemap().map(({ url }) => url);
  assert.equal(new Set(urls).size, urls.length);
  const paths = urls.map(url => new URL(url).pathname);
  for (const path of [
    "/nexus",
    "/nexus/pdf-reader",
    "/agent-lab",
    "/agent/app",
    "/privacy",
    "/arcade/tower-defense",
    "/arcade/grovehold",
    "/bible-study",
    "/journal",
    "/gallery",
    "/academy/arf",
    "/academy/rcfe",
    "/tools/career-agent",
    "/seven-stars",
    "/xl2gws",
    "/work",
    "/work/enterprise-endpoint-automation",
  ]) {
    assert.ok(paths.includes(path), `missing ${path}`);
  }
  for (const path of ["/admin", "/development/enterprise-endpoint", "/account", "/profile", "/nexus/founding-beta", "/toolbox", "/resume", "/"]) {
    assert.equal(paths.includes(path), false, `unexpected ${path}`);
  }

  const source = await readFile(new URL("../app/nexus-os/star-matrix/[star]/page.tsx", import.meta.url), "utf8");
  const stars = [...source.matchAll(/^ {2}(\w+): \{ id:/gm)].map(match => match[1]);
  assert.deepEqual(stars, ["awareness", "memory", "empathy", "courage", "wisdom", "unity", "transcendence"]);
  for (const star of stars) {
    assert.ok(paths.includes(`/nexus-os/star-matrix/${star}`), `missing star ${star}`);
  }
});
