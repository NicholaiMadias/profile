import assert from "node:assert/strict";
import { glob, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("published photos carry no EXIF block, which can hold GPS coordinates", async () => {
  const tagged = [];
  for await (const file of glob("public/**/*.{jpg,jpeg,JPG,JPEG}", { cwd: root })) {
    const bytes = await readFile(new URL(encodeURI(file.replaceAll("\\", "/")), root));
    if (bytes.includes("Exif\0\0", 0, "latin1")) tagged.push(file);
  }
  assert.deepEqual(tagged, []);
});

test("the host redirects .html addresses to clean paths but keeps the Google verification file", async () => {
  const { redirects } = JSON.parse(await readFile(new URL("vercel.json", root), "utf8"));
  const rule = redirects.find(({ destination }) => destination === "/$1");
  const source = new RegExp(`^${rule.source}$`);
  assert.equal("/unzip/privacy.html".replace(source, rule.destination), "/unzip/privacy");
  assert.equal(source.test("/google1afd64b671da5fb1.html"), false);
  assert.equal(source.test("/unzip/privacy"), false);
});

test("the dev assistant mockup says its responses are simulated", async () => {
  const html = await readFile(new URL("public/tools/gemini-cross-platform-dev-assistant/index.html", root), "utf8");
  assert.match(html, /role="note"[^>]*>Interface demo\. Every response is scripted/);
  assert.match(html, /\[Simulated: nothing was run\]/);
  assert.match(html, /name="robots" content="noindex"/);
});
