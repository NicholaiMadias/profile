import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { checkStaticExport, findBrokenLinks } from "../scripts/check-static-export.mjs";

test("static export check catches absent and empty routes and broken Nexus asset references", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "profile-export-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "profile"));
  await mkdir(join(root, "nexus-preview"));
  await writeFile(join(root, "profile", "index.html"), "<title>Profile</title>");
  await writeFile(join(root, "index.html"), "");
  await writeFile(
    join(root, "nexus-preview", "nexus-os.html"),
    '<link href="/tools/nexus-os-assets/style.css"><script src="/nexus-preview/nexus-os-assets/client.js"></script>',
  );
  const { missing } = await checkStaticExport(root);
  assert.ok(missing.includes("/"));
  assert.ok(missing.includes("/arcade"));
  assert.ok(missing.includes("/nexus-preview/nexus-os.html link to style.css"));
  assert.ok(!missing.includes("/nexus-preview/nexus-os.html link to client.js"));
  assert.ok(!missing.includes("/profile"));
});

test("link check reports only same-site links that nothing serves or redirects", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "profile-links-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "docs"));
  await writeFile(join(root, "about.html"), "ok");
  await writeFile(join(root, "a & b.png"), "ok");
  await writeFile(
    join(root, "docs", "index.html"),
    `<a href="/about">1</a><a href="../about#x">2</a><a href="/old">3</a><a href="https://example.com/x">4</a>
     <a href="mailto:a@example.com">5</a><img src="/a%20&amp;%20b.png"><script>const x = '<a href="/scripted">';</script>
     <a href="/gone?q=1">6</a><script src="missing.js"></script>`,
  );
  assert.deepEqual(await findBrokenLinks(root, [{ source: "/old" }]), [
    "/gone (linked from /docs/index.html)",
    "/missing.js (linked from /docs/index.html)",
  ]);
});

test("link check resolves folder index pages at the no-slash URL the host serves", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "profile-index-links-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, "admin-router"));
  await writeFile(join(root, "admin-router", "content-main.js"), "ok");
  await writeFile(
    join(root, "admin-router", "index.html"),
    '<script src="content-main.js"></script><script src="/admin-router/content-main.js"></script>',
  );
  assert.deepEqual(await findBrokenLinks(root, []), [
    "/content-main.js (linked from /admin-router/index.html)",
  ]);
});
