import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { checkStaticExport } from "../scripts/check-static-export.mjs";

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
