import test from "node:test";
import assert from "node:assert/strict";
import * as zip from "@zip.js/zip.js";
import {
  openArchive,
  safePath,
  safePathSegments,
  folderNameFor,
  previewKind,
  buildTree,
  formatBytes,
  ERRORS,
} from "../public/unzip/archive.js";
import { planDriveFolders, readDriveState } from "../public/unzip/drive.js";

zip.configure({ useWebWorkers: false });

async function makeZip(files, options = {}) {
  const writer = new zip.ZipWriter(new zip.Uint8ArrayWriter(), options);
  for (const [name, content] of files) {
    if (content === null) await writer.add(name, undefined, { directory: true });
    else if (typeof content === "string") await writer.add(name, new zip.TextReader(content));
    else await writer.add(name, new zip.Uint8ArrayReader(content));
  }
  return writer.close();
}

const SAMPLE = [
  ["docs/", null],
  ["docs/readme.txt", "Hello from Open Doors"],
  ["docs/notes/plan.md", "# Plan"],
  ["photo.png", new Uint8Array([137, 80, 78, 71, 1, 2, 3])],
];

test("lists files, folders and totals of a plain zip", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  assert.deepEqual(
    archive.files.map((e) => e.path).sort(),
    ["docs/notes/plan.md", "docs/readme.txt", "photo.png"]
  );
  assert.equal(archive.summary.fileCount, 3);
  assert.equal(archive.summary.folderCount, 2);
  assert.equal(archive.summary.encrypted, false);
  const readme = archive.files.find((e) => e.name === "readme.txt");
  assert.equal(await archive.readText(readme), "Hello from Open Doors");
  await archive.close();
});

test("extracts every file through the write callback with progress", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  const written = new Map();
  let lastProgress;
  const result = await archive.extract(null, async (entry, blob) => {
    written.set(entry.path, new Uint8Array(await blob.arrayBuffer()));
  }, { onProgress: (p) => { lastProgress = p; } });
  assert.equal(result.extracted, 3);
  assert.deepEqual([...written.get("photo.png")], [137, 80, 78, 71, 1, 2, 3]);
  assert.equal(lastProgress.doneFiles, 3);
  assert.equal(lastProgress.totalFiles, 3);
});

for (const [label, options] of [
  ["ZipCrypto", { password: "s3cret", zipCrypto: true }],
  ["AES-256", { password: "s3cret", encryptionStrength: 3 }],
  ["AES-128", { password: "s3cret", encryptionStrength: 1 }],
]) {
  test(`opens a ${label} password-protected zip`, async () => {
    const archive = await openArchive(zip, await makeZip(SAMPLE, options));
    assert.equal(archive.summary.encrypted, true);
    const readme = archive.files.find((e) => e.name === "readme.txt");
    assert.equal(readme.encryption, label.startsWith("AES") ? "AES" : "ZipCrypto");

    await assert.rejects(archive.readText(readme), { code: ERRORS.PASSWORD_REQUIRED });
    await assert.rejects(archive.extract(null, async () => {}), { code: ERRORS.PASSWORD_REQUIRED });

    assert.equal(await archive.verifyPassword("wrong"), false);
    assert.equal(archive.hasPassword, false);
    assert.equal(await archive.verifyPassword("s3cret"), true);
    assert.equal(archive.hasPassword, true);
    assert.equal(await archive.readText(readme), "Hello from Open Doors");

    const result = await archive.extract(null, async () => {});
    assert.equal(result.extracted, 3);
  });
}

test("a wrong password set directly fails clearly during extraction", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE, { password: "right", encryptionStrength: 3 }));
  archive.setPassword("nope");
  await assert.rejects(archive.extract(null, async () => {}), { code: ERRORS.WRONG_PASSWORD });
});

test("rejects files that are not zips", async () => {
  await assert.rejects(
    openArchive(zip, new TextEncoder().encode("definitely not a zip file at all")),
    { code: ERRORS.NOT_A_ZIP }
  );
});

test("entry names cannot escape the extraction folder (zip slip)", () => {
  assert.equal(safePath("../../etc/passwd"), "etc/passwd");
  assert.equal(safePath("/abs/path.txt"), "abs/path.txt");
  assert.equal(safePath("C:\\Windows\\system32\\evil.dll"), "Windows/system32/evil.dll");
  assert.equal(safePath("a/./b/../c.txt"), "a/c.txt");
  assert.equal(safePath("ok/\u0000bad\u0007name.txt"), "ok/badname.txt");
  assert.equal(safePath("trailing. "), "trailing");
  assert.equal(safePath("con.txt"), "_con.txt");
  assert.deepEqual(safePathSegments("../.."), []);
});

test("crafted entry names are cleaned and duplicates kept apart", async () => {
  const archive = await openArchive(zip, await makeZip([
    ["../../evil.txt", "a"],
    ["evil.txt", "b"],
  ]));
  assert.deepEqual(archive.files.map((e) => e.path).sort(), ["evil (2).txt", "evil.txt"]);
});

test("refuses archives with too many entries", async () => {
  const data = await makeZip([["a.txt", "1"], ["b.txt", "2"], ["c.txt", "3"]]);
  await assert.rejects(openArchive(zip, data, { limits: { maxEntries: 2 } }), { code: ERRORS.TOO_MANY_ENTRIES });
});

test("stops a file that expands beyond the size limit", async () => {
  const big = new Uint8Array(200_000); // zeros compress very well
  const archive = await openArchive(zip, await makeZip([["big.bin", big]]), {
    limits: { maxEntryBytes: 1_000_000, bombMinBytes: 100_000, maxRatio: 50 },
  });
  const entry = archive.files[0];
  assert.equal(entry.suspicious, true);
  await assert.rejects(archive.readEntry(entry), { code: ERRORS.SUSPICIOUS_RATIO });

  const capped = await openArchive(zip, await makeZip([["big.bin", big]]), {
    limits: { maxEntryBytes: 50_000 },
  });
  await assert.rejects(capped.readEntry(capped.files[0]), { code: ERRORS.TOO_LARGE });
});

test("total size limit blocks oversized extraction before it starts", async () => {
  const archive = await openArchive(zip, await makeZip([["a.bin", new Uint8Array(5000)]]), {
    limits: { maxTotalBytes: 1000 },
  });
  let wrote = 0;
  await assert.rejects(archive.extract(null, async () => { wrote += 1; }), { code: ERRORS.TOO_LARGE });
  assert.equal(wrote, 0);
});

test("cancelling stops extraction", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(archive.extract(null, async () => {}, { signal: controller.signal }), { code: ERRORS.CANCELLED });
});

test("helpers name folders, previews and sizes sensibly", async () => {
  assert.equal(folderNameFor("Project Files.zip"), "Project Files");
  assert.equal(folderNameFor("../weird/archive.ZIP"), "archive");
  assert.equal(previewKind("a/b/readme.md"), "text");
  assert.equal(previewKind("pic.JPG"), "image");
  assert.equal(previewKind("doc.pdf"), "pdf");
  assert.equal(previewKind("setup.exe"), "none");
  assert.equal(formatBytes(1536), "1.5 KB");
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  const tree = buildTree(archive.entries);
  assert.deepEqual([...tree.folders.keys()], ["docs"]);
  assert.deepEqual(tree.folders.get("docs").files.map((f) => f.name), ["readme.txt"]);
  assert.deepEqual([...tree.folders.get("docs").folders.keys()], ["notes"]);
});

test("Drive folder plan creates each parent once, in order", () => {
  const plan = planDriveFolders(["a/b/c.txt", "a/d.txt", "e.txt", "a/b/f/g.txt"]);
  assert.deepEqual(plan, ["a", "a/b", "a/b/f"]);
});

test("the vendored browser build reads AES zips the same way", async () => {
  const vendored = await import("../public/unzip/vendor/zip/zip-core-external.min.js");
  vendored.configure({ useWebWorkers: false });
  for (const name of ["ZipReader", "BlobReader", "Uint8ArrayReader", "ERR_ENCRYPTED", "ERR_INVALID_PASSWORD"]) {
    assert.ok(vendored[name], `vendored build exports ${name}`);
  }
  const archive = await openArchive(vendored, new Blob([await makeZip(SAMPLE, { password: "pw", encryptionStrength: 3 })]));
  assert.equal(await archive.verifyPassword("pw"), true);
  assert.equal(await archive.readText(archive.files.find((e) => e.name === "readme.txt")), "Hello from Open Doors");
});

test("every element the page script uses exists in the page", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../public/unzip/index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../public/unzip/app.js", import.meta.url), "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  const used = new Set([...script.matchAll(/\$\('([^']+)'\)/g)].map((m) => m[1]));
  const missing = [...used].filter((id) => !ids.has(id));
  assert.deepEqual(missing, []);
});

test("Drive launch state is parsed safely", () => {
  const state = readDriveState(
    "?state=" + encodeURIComponent(JSON.stringify({ ids: ["1AbCdEfGhIjKlMnOp", "bad id!"], action: "open", userId: "123" }))
  );
  assert.deepEqual(state.ids, ["1AbCdEfGhIjKlMnOp"]);
  assert.equal(state.action, "open");
  assert.equal(readDriveState("?state=not-json"), null);
  assert.equal(readDriveState(""), null);
});

test("unzip pages use absolute /unzip paths, since the host serves /unzip without a trailing slash", async () => {
  const { readFile } = await import("node:fs/promises");
  for (const page of ["index.html", "privacy.html", "terms.html", "support.html"]) {
    const html = await readFile(new URL(`../public/unzip/${page}`, import.meta.url), "utf8");
    const refs = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
    const relative = refs.filter((r) => !/^(\/unzip(\/|$)|https:\/\/|mailto:|#)/.test(r));
    assert.deepEqual(relative, [], `${page} has relative links`);
    assert.doesNotMatch(html, /support email to be added|Draft for review/);
  }
  const manifest = JSON.parse(await readFile(new URL("../public/unzip/manifest.webmanifest", import.meta.url), "utf8"));
  assert.equal(manifest.start_url, "/unzip");
  assert.ok(manifest.icons.every((i) => i.src.startsWith("/unzip/")));
});

test("Search Console verification file is served at the exact address Google checks", async () => {
  const { readFile } = await import("node:fs/promises");
  const vercel = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  const rule = (vercel.rewrites || []).find((r) => r.source === "/google1afd64b671da5fb1.html");
  assert.ok(rule, "rewrite for the verification file");
  const body = await readFile(new URL(`../public${rule.destination}`, import.meta.url), "utf8");
  assert.equal(body, "google-site-verification: google1afd64b671da5fb1.html");
});

test("Search Console meta tag is in the site's head metadata", async () => {
  const { readFile } = await import("node:fs/promises");
  const layout = await readFile(new URL("../app/layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /verification:\s*\{\s*google:\s*'c1JTxDKqR2ueEiGZGCEMioU6Km8hzu1jXyMCh6HNHp8'/);
});

// ---------- Existing files: ask before replacing ----------
import {
  OVERWRITE_CHOICES,
  SkippedFileError,
  createOverwritePolicy,
  existingFileHandle,
  isSkippedFileError,
} from "../public/unzip/overwrite.js";

function notFound() {
  const e = new Error("not found");
  e.name = "NotFoundError";
  return e;
}

/** In-memory stand-in for a FileSystemDirectoryHandle. */
function fakeDir(initial = {}) {
  const files = new Map(Object.entries(initial));
  const errors = new Map();
  const dir = {
    files,
    errors,
    writes: [],
    async getDirectoryHandle() {
      return dir;
    },
    async getFileHandle(name, options = {}) {
      if (errors.has(name)) throw errors.get(name);
      if (!files.has(name)) {
        if (!options.create) throw notFound();
        files.set(name, "");
      }
      return {
        kind: "file",
        name,
        async createWritable() {
          let buffer = ""; // createWritable truncates by default
          return {
            async write(blob) {
              buffer = typeof blob === "string" ? blob : await blob.text();
            },
            async close() {
              files.set(name, buffer);
              dir.writes.push(name);
            },
          };
        },
      };
    },
  };
  return dir;
}

test("existingFileHandle: only NotFoundError means the name is free", async () => {
  const dir = fakeDir({ "a.txt": "old" });
  assert.equal((await existingFileHandle(dir, "a.txt")).name, "a.txt");
  assert.equal(await existingFileHandle(dir, "b.txt"), null);
  for (const name of ["NotAllowedError", "SecurityError", "TypeMismatchError", "AbortError"]) {
    const err = new Error(name);
    err.name = name;
    dir.errors.set("c.txt", err);
    await assert.rejects(existingFileHandle(dir, "c.txt"), (e) => e === err);
  }
  const plain = new Error("no name");
  dir.errors.set("c.txt", plain);
  await assert.rejects(existingFileHandle(dir, "c.txt"), (e) => e === plain);
});

test("overwrite policy asks once per file and remembers Replace all", async () => {
  const asked = [];
  const answers = [OVERWRITE_CHOICES.REPLACE, OVERWRITE_CHOICES.SKIP, OVERWRITE_CHOICES.REPLACE_ALL];
  const policy = createOverwritePolicy(async (path) => {
    asked.push(path);
    return answers.shift();
  });
  assert.equal(await policy.decide("a.txt"), "replace");
  assert.equal(await policy.decide("b.txt"), "skip");
  assert.equal(await policy.decide("c.txt"), "replace");
  assert.equal(await policy.decide("d.txt"), "replace");
  assert.equal(await policy.decide("e.txt"), "replace");
  assert.deepEqual(asked, ["a.txt", "b.txt", "c.txt"]);
  assert.equal(policy.replaceAll, true);
  // A new extraction starts fresh.
  assert.equal(createOverwritePolicy(async () => "skip").replaceAll, false);
});

test("overwrite policy: cancel, dismissal or an unknown answer stops extraction without replacing", async () => {
  for (const answer of [OVERWRITE_CHOICES.CANCEL, "", undefined, "yes"]) {
    const policy = createOverwritePolicy(async () => answer);
    await assert.rejects(policy.decide("a.txt"), { name: "AbortError" });
    assert.equal(policy.replaceAll, false);
  }
});

test("skipped files are recognised after the archive core wraps writer errors", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  const result = await archive.extract(null, async (entry) => {
    if (entry.name === "readme.txt") throw new SkippedFileError(entry.path);
  }, { continueOnError: true });
  assert.equal(result.extracted, 2);
  assert.equal(result.failed.length, 1);
  assert.equal(isSkippedFileError(result.failed[0].error), true);
  assert.equal(isSkippedFileError(new Error("other")), false);
  await archive.close();
});

test("cancelling from the overwrite prompt stops extraction even with continueOnError", async () => {
  const archive = await openArchive(zip, await makeZip(SAMPLE));
  const policy = createOverwritePolicy(async () => OVERWRITE_CHOICES.CANCEL);
  let writes = 0;
  await assert.rejects(
    archive.extract(null, async () => {
      writes += 1;
      await policy.decide("x");
    }, { continueOnError: true }),
    { code: ERRORS.CANCELLED }
  );
  assert.equal(writes, 1);
  await archive.close();
});

test("the page asks before replacing and no longer refuses existing files", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(new URL("../public/unzip/app.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../public/unzip/index.html", import.meta.url), "utf8");
  assert.doesNotMatch(app, /choose an empty destination folder/);
  assert.match(app, /existingFileHandle\(dir, entry\.name\)/);
  assert.match(app, /createOverwritePolicy\(askOverwrite\)/);
  for (const choice of ["replace", "replace-all", "skip", "cancel"]) {
    assert.match(html, new RegExp('data-choice="' + choice + '"'));
  }
  assert.match(html, /<dialog id="overwrite-dialog" aria-labelledby="overwrite-title" aria-describedby="overwrite-text">/);
});
