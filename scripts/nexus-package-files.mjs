import { promises as fs } from 'node:fs';
import path from 'node:path';
import { VAULT_FILES, storeManifest, storePanelHtml } from './nexus-store-build.mjs';

// Only files deliberately listed here may be published in the Nexus AI ZIP.
// Keep this list in sync with the extension and companion entry points.
const extension = [
  'background.js', 'browser-agent.js', 'host-panel.css', 'host-panel.html',
  'host-panel.js', 'manifest.json', 'panel.css', 'panel.html', 'panel.js', 'tabs.js',
  'profiles.js', 'pdf-extract.js', 'pdf-reader.js', 'pdf-samples.js',
  'signature-layout.js', 'signature.css', 'signature.html',
  'signature.js', 'workspace.js',
  'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png', 'icons/header-mark.png',
  // Unzip tool. Generated from the Open Doors Unzip desktop project.
  'unzip/app.css',
  'unzip/icons/icon.svg',
  'unzip/js/app.js',
  'unzip/js/archive.js',
  'unzip/js/config.js',
  'unzip/js/drive.js',
  'unzip/nexus.css',
  'unzip/unzip.html',
  'unzip/vendor/font.LICENSE.txt',
  'unzip/vendor/font.woff2',
  'unzip/vendor/libarchive.LICENSE.txt',
  'unzip/vendor/libarchive.js',
  'unzip/vendor/libarchive.wasm',
  'unzip/vendor/rar-worker.js',
  'unzip/vendor/unrar-js.LICENSE.txt',
  'unzip/vendor/unrar.LICENSE.txt',
  'unzip/vendor/unrar.wasm',
  'unzip/vendor/worker-bundle.js',
  'unzip/vendor/zip.LICENSE.txt',
  'unzip/vendor/zip.min.js',
];
const companion = [
  'assistant.mjs', 'bridge.mjs', 'bridge/claude-cap.mjs', 'bridge/cline.mjs', 'bridge/nexus-lite.mjs', 'bridge/providers.mjs',
  'bridge/secret-manager.mjs', 'integrations.json', 'LICENSE', 'lmstudio.mjs',
  'package-lock.json', 'package.json', 'public/app.js', 'public/index.html',
  'public/nexus-mark.svg', 'public/style.css', 'session-store.mjs',
  'terminal.mjs', 'vault.mjs',
];

export const NEXUS_ASSIST_FILES = [
  ['nexus-public/README.md', 'README.md'],
  ['nexus-public/REVIEW-STUDIO.md', 'REVIEW-STUDIO.md'],
  ['nexus-public/review-studio.mjs', 'review-studio.mjs'],
  ['LICENSE', 'LICENSE'],
  ['node_modules/pdf-lib/dist/pdf-lib.min.js', 'extension/vendor/pdf-lib.min.js'],
  ['node_modules/pdf-lib/LICENSE.md', 'extension/vendor/pdf-lib.LICENSE.md'],
  ['node_modules/pdfjs-dist/build/pdf.min.mjs', 'extension/vendor/pdf.min.mjs'],
  ['node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'extension/vendor/pdf.worker.min.mjs'],
  ['node_modules/pdfjs-dist/LICENSE', 'extension/vendor/pdfjs.LICENSE'],
  ...extension.map(file => [`nexus-public/extension/${file}`, `extension/${file}`]),
  ...companion.map(file => [`nexus-public/companion/${file}`, `companion/${file}`]),
];

// The Nexus Vault password manager stays out of the public download, as it does from
// the Chrome Web Store build, until it has had an independent security review. Its
// files, its sidebar link and the permissions only it needs are removed here.
export function assertNoVault(entries) {
  for (const [name, content] of Object.entries(entries)) {
    if (!name.startsWith('extension/')) continue;
    if (VAULT_FILES.some(file => name === `extension/${file}`)) throw new Error(`Vault file in public download: ${name}`);
    if (/\.(html|js|json)$/.test(name) && /vault\.html|vault\.js|pwnedpasswords/.test(Buffer.from(content).toString())) {
      throw new Error(`Public download still refers to the vault: ${name}`);
    }
  }
}

export async function collectNexusAssistFiles(projectRoot) {
  const entries = {};
  for (const [source, destination] of NEXUS_ASSIST_FILES) {
    const file = path.join(projectRoot, source);
    const metadata = await fs.lstat(file);
    if (!metadata.isFile() || metadata.isSymbolicLink()) {
      throw new Error(`Nexus package source must be a regular file: ${source}`);
    }
    let content = await fs.readFile(file);
    if (destination === 'extension/manifest.json') {
      content = Buffer.from(`${JSON.stringify(storeManifest(JSON.parse(content.toString())), null, 2)}\n`);
    } else if (destination === 'extension/panel.html') {
      content = Buffer.from(storePanelHtml(content.toString()));
    }
    entries[destination] = new Uint8Array(content);
  }
  assertNoVault(entries);
  return entries;
}
