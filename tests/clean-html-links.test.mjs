import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("public pages link to the clean Studio League and Nexus OS preview URLs", async () => {
  const tools = await readFile(new URL("../app/tools/page.tsx", import.meta.url), "utf8");
  const agent = await readFile(new URL("../app/agent/page.tsx", import.meta.url), "utf8");
  assert.match(tools, /href="\/nexus-preview\/nexus-os"/);
  assert.doesNotMatch(tools, /href="\/nexus-preview\/nexus-os\.html"/);
  assert.match(agent, /href="\/studio-league"/);
  assert.doesNotMatch(agent, /href="\/studio-league\.html"/);
});

test("legacy Nexus OS and Studio League HTML URLs redirect to the live clean paths", async () => {
  const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  const redirects = Object.fromEntries(
    (vercel.redirects || []).map((rule) => [rule.source, rule.destination]),
  );
  assert.equal(redirects["/tools/nexus-os.html"], "/nexus-preview/nexus-os");
  assert.equal(redirects["/nexus-preview/nexus-os.html"], "/nexus-preview/nexus-os");
  assert.equal(redirects["/studio-league.html"], "/studio-league");
});
