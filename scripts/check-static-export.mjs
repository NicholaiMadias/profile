import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const pages = [
  "/",
  "/admin",
  "/profile",
  "/blog",
  "/blog/from-task-bots-to-ai-coworkers",
  "/journal",
  "/academy/arf",
  "/academy/rcfe",
  "/tools",
  "/tools/enterprise-endpoint",
  "/gallery",
  "/arcade",
  "/bible-study",
  "/resume",
  "/work",
  "/work/enterprise-endpoint-automation",
  "/seven-stars",
  "/toolbox",
  "/arcade/nation-builder",
  "/arcade/grovehold",
  "/arcade/code-matrix",
  "/arcade/relay-protocol",
  "/arcade/match3",
  "/arcade/store",
  "/arcade/certificates",
  "/arcade/hidden-signal",
  "/arcade/assistant",
  "/arcade/tools",
  "/arcade/beta",
  "/terms",
  "/arcade/tower-defense",
  "/arcade/classics/multiverse",
  "/arcade/classics/matrix-lore",
  "/arcade/classics/noah-and-norea",
  "/nexus-os/matrix-of-conscience",
  "/nexus",
  "/nexus/pdf-reader",
  "/pdf-signer",
  "/pdf-signer/privacy",
  "/pdf-signer/terms",
  "/pdf-signer/support",
  "/pdf-signer/sign",
  "/pdf-signer/pricing",
];

const files = [
  "sitemap.xml",
  "nexus-knowledge.json",
  "arf-question-bank.json",
  "rcfe-question-bank.json",
  "matrix-lore-expanded.html",
  "Matrix of Conscience_ Multiverse Arcade.html",
  "Noah & Norea_ Cleansing the Gloom.html",
  "gallery/photo.jpg",
  "gallery/clip-1.mp4",
  "gallery/clip-2.mp4",
  "gallery/clip-3.mp4",
  "favicon.ico",
  "nexus-preview/nexus-os.html",
  "nexus-preview/nexus-os-assets/style.css",
  "nexus-preview/nexus-os-assets/client.js",
  "downloads/nexus-assistant-preview.zip",
  "nexus-pdf-reader/pdf.worker.min.mjs",
  "downloads/nexus-os-preview.zip",
  "workspace/index.html",
  "workspace/workspace.js",
  "workspace/workspace.css",
  "workspace/json-workbench.js",
  "workspace/text-stats.js",
  "tools/enterprise-endpoint/command-center.html",
  "tools/enterprise-endpoint/command-center-assets/app.js",
  "tools/enterprise-endpoint/command-center-assets/style.css",
  "arcade/nation-builder-game/index.html",
  "arcade/nation-builder-game/LICENSE",
  "arcade/nation-builder-game/NOTICE",
  "arcade/nation-builder-game/assets/music/menu.mp3",
  "arcade/nation-builder-game/assets/music/play.mp3",
  "arcade/nation-builder-game/assets/music/tense.mp3",
  "arcade/grovehold-game/index.html",
  "arcade/grovehold-game/main.js",
  "arcade/grovehold-game/grovehold.css",
  "arcade/grovehold-game/ai.js",
  "arcade/grovehold-game/sim.js",
  "arcade/grovehold-game/audio.js",
  "arcade/points.js",
  "arcade/store.js",
  "arcade/nation-builder-hook.js",
  "arcade/classic-hooks.js",
  "arcade/relay-patrol/index.html",
  "arcade/relay-patrol/patrol.js",
  "arcade/relay-patrol/LICENSE",
  "arcade/grovehold-game/LICENSE",
  "arcade/grovehold-game/NOTICE",
  "pdf-signer/index.html",
  "pdf-signer/sign.html",
  "pdf-signer/privacy.html",
  "pdf-signer/terms.html",
  "pdf-signer/support.html",
  "pdf-signer/pricing.html",
  "pdf-signer/pricing.js",
  "pdf-signer/app.js",
  "pdf-signer/sign.js",
  "pdf-signer/config.js",
  "pdf-signer/vendor/pdf-lib.min.js",
  "pdf-signer/vendor/pdf.min.mjs",
  "pdf-signer/vendor/pdf.worker.min.mjs",
];

const { redirects: hostRedirects } = JSON.parse(
  await readFile(join(import.meta.dirname, "..", "vercel.json"), "utf8"),
);

// Vercel serves folder index pages at the directory path without a trailing slash,
// so /admin-router is the document URL rather than /admin-router/index.html.
function exportedPageUrl(file) {
  if (file === "index.html") return "/";
  if (file.endsWith("/index.html")) return `/${file.slice(0, -"/index.html".length)}`;
  return `/${file}`;
}

// Follow every same-site href/src/poster/srcset in the exported HTML. Links written by
// scripts at runtime are not covered.
export async function findBrokenLinks(directory, redirects = hostRedirects) {
  const files = (await readdir(directory, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join("/"));
  const served = new Set(files.map((file) => `/${file}`));
  const redirected = new Set(redirects.map(({ source }) => source));
  const resolves = (path) => {
    const bare = path.replace(/\/$/, "");
    return bare === "" || redirected.has(bare) || served.has(path) ||
      served.has(`${bare}.html`) || served.has(`${bare}/index.html`);
  };
  const broken = new Set();
  for (const file of files.filter((name) => name.endsWith(".html"))) {
    const html = (await readFile(join(directory, file), "utf8"))
      .replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, "$1");
    const base = new URL(encodeURI(exportedPageUrl(file)), "http://site.invalid");
    for (const [, raw] of html.matchAll(/\s(?:href|src|poster|srcset)="([^"]+)"/g)) {
      const value = raw.replaceAll("&amp;", "&");
      if (value.startsWith("#") || value.includes("${") || !URL.canParse(value, base)) continue;
      const url = new URL(value, base);
      if (url.origin !== base.origin) continue;
      const path = decodeURIComponent(url.pathname);
      if (!resolves(path)) broken.add(`${path} (linked from /${file})`);
    }
  }
  return [...broken].sort();
}

export async function checkStaticExport(directory) {
  const entries = [
    ...pages.map((page) => [
      page,
      page === "/"
        ? ["index.html"]
        : [`${page.slice(1)}.html`, `${page.slice(1)}/index.html`],
    ]),
    ...files.map((file) => [`/${file}`, [file]]),
  ];
  const missing = [];
  for (const [name, candidates] of entries) {
    let found = false;
    for (const candidate of candidates) {
      try {
        const info = await stat(join(directory, candidate));
        if (info.isFile() && info.size > 0) {
          found = true;
          break;
        }
      } catch (error) {
        if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
      }
    }
    if (!found) missing.push(name);
  }

  const nationBuilderPage = [
    "arcade/nation-builder.html",
    "arcade/nation-builder/index.html",
  ];
  for (const candidate of nationBuilderPage) {
    try {
      const page = await readFile(join(directory, candidate), "utf8");
      if (!page.includes('src="/arcade/nation-builder-game"')) {
        missing.push("/arcade/nation-builder iframe");
      }
      break;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  const groveholdPage = [
    "arcade/grovehold.html",
    "arcade/grovehold/index.html",
  ];
  for (const candidate of groveholdPage) {
    try {
      const page = await readFile(join(directory, candidate), "utf8");
      if (!page.includes('src="/arcade/grovehold-game"')) {
        missing.push("/arcade/grovehold iframe");
      }
      if (page.includes("grovehold-game/index.html")) {
        missing.push("/arcade/grovehold explicit index.html");
      }
      break;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  if (!missing.includes("/arcade/grovehold-game/index.html")) {
    const game = await readFile(
      join(directory, "arcade/grovehold-game/index.html"),
      "utf8",
    );
    if (!game.includes('src="/arcade/grovehold-game/main.js"')) {
      missing.push("/arcade/grovehold-game/index.html script");
    }
    if (!game.includes('href="/arcade/grovehold-game/grovehold.css"')) {
      missing.push("/arcade/grovehold-game/index.html style");
    }
  }

  if (!missing.includes("/arcade/nation-builder-game/index.html")) {
    const game = await readFile(
      join(directory, "arcade/nation-builder-game/index.html"),
      "utf8",
    );
    if (!game.includes('"/arcade/nation-builder-game/_next/')) {
      missing.push("/arcade/nation-builder-game/index.html base path");
    }
    const pageScript = game.match(
      /\/arcade\/nation-builder-game\/_next\/static\/chunks\/app\/page-[^"]+\.js/,
    );
    if (!pageScript) {
      missing.push("/arcade/nation-builder-game/index.html page script");
    } else {
      const script = await readFile(
        join(directory, pageScript[0].slice(1)),
        "utf8",
      );
      if (!script.includes('"/arcade/nation-builder-game"')) {
        missing.push("/arcade/nation-builder-game music base path");
      }
      for (const track of ["menu.mp3", "play.mp3", "tense.mp3"]) {
        if (!script.includes(`/assets/music/${track}`)) {
          missing.push(`/arcade/nation-builder-game music ${track}`);
        }
      }
    }
  }

  if (!missing.includes("/nexus-preview/nexus-os.html")) {
    const preview = await readFile(
      join(directory, "nexus-preview/nexus-os.html"),
      "utf8",
    );
    for (const asset of ["style.css", "client.js"]) {
      if (!preview.includes(`"/nexus-preview/nexus-os-assets/${asset}"`)) {
        missing.push(`/nexus-preview/nexus-os.html link to ${asset}`);
      }
    }
  }
  missing.push(...(await findBrokenLinks(directory)));
  return { checked: entries.length, missing };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const { checked, missing } = await checkStaticExport(
    resolve(process.argv[2] ?? join(import.meta.dirname, "..", "out")),
  );
  if (missing.length) {
    console.error(
      `Static export is missing or has invalid references:\n- ${missing.join("\n- ")}`,
    );
    process.exitCode = 1;
  } else {
    console.log(`Verified ${checked} static export pages and assets.`);
  }
}
