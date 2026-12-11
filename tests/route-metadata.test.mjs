import assert from "node:assert/strict";
import { glob, readFile } from "node:fs/promises";
import test from "node:test";

const appRoot = new URL("../app/", import.meta.url);

test("public routes set their own metadata instead of inheriting the homepage card", async () => {
  const missing = [];
  for await (const file of glob("**/page.tsx", { cwd: appRoot })) {
    if (file === "page.tsx" || file === "profile/page.tsx") continue;
    const pageUrl = new URL(file, appRoot);
    const source = await readFile(pageUrl, "utf8");
    const layoutPath = file.replace(/page\.tsx$/, "layout.tsx");
    let layout = "";
    try {
      layout = await readFile(new URL(layoutPath, appRoot), "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (!`${source}\n${layout}`.includes("pageMetadata(")) missing.push(file);
  }
  assert.deepEqual(missing, []);
});

test("bible study metadata uses the nicholai.online name", async () => {
  for await (const file of glob("**/page.tsx", { cwd: new URL("../app/bible-study/", import.meta.url) })) {
    const source = await readFile(new URL(file, new URL("../app/bible-study/", import.meta.url)), "utf8");
    assert.equal(source.includes("Voice of Jesus Ministry"), false, file);
    assert.ok(source.includes("Nicholai.online"), file);
  }
});

test("the homepage profile card is a ProfilePage about Nicholai", async () => {
  const source = await readFile(new URL("../app/profile/page.tsx", import.meta.url), "utf8");
  assert.match(source, /"@type": "ProfilePage"/);
  assert.match(source, /"@type": "Person"/);
  assert.match(source, /mainEntity: person/);
});
