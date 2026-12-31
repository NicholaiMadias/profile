import { promises as fs } from 'node:fs';
import path from 'node:path';

// Chrome Web Store build of Nexus AI. The password vault stays out of the
// store build until it has had an independent security review and browser
// testing, so its files, its link and the permissions only it needs are removed.
export const VAULT_FILES = [
  'vault-crypto.js', 'vault-drive.js', 'vault-fill.js', 'vault-model.js',
  'vault.css', 'vault.html', 'vault.js',
];

export const STORE_EXTENSION_FILES = [
  'background.js', 'browser-agent.js', 'host-panel.css', 'host-panel.html',
  'host-panel.js', 'manifest.json', 'panel.css', 'panel.html', 'panel.js', 'tabs.js',
  'profiles.js', 'pdf-extract.js', 'pdf-reader.js', 'pdf-samples.js',
  'signature-layout.js', 'signature.css', 'signature.html',
  'signature.js', 'workspace.js',
  'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png', 'icons/icon128.png', 'icons/header-mark.png',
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

const VENDOR_FILES = [
  ['node_modules/pdf-lib/dist/pdf-lib.min.js', 'vendor/pdf-lib.min.js'],
  ['node_modules/pdf-lib/LICENSE.md', 'vendor/pdf-lib.LICENSE.md'],
  ['node_modules/pdfjs-dist/build/pdf.min.mjs', 'vendor/pdf.min.mjs'],
  ['node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'vendor/pdf.worker.min.mjs'],
  ['node_modules/pdfjs-dist/LICENSE', 'vendor/pdfjs.LICENSE'],
];

const VAULT_LINK = '<p><a href="vault.html">Open Nexus Vault password manager →</a></p>';
const VAULT_ONLY_HOSTS = ['https://api.pwnedpasswords.com/*'];
export const STORE_DESCRIPTION =
  'Local AI side panel that reads PDFs, plus a private PDF signer and archive opener.';

export function storeManifest(manifest) {
  const result = structuredClone(manifest);
  result.description = STORE_DESCRIPTION;
  result.permissions = result.permissions.filter(permission => permission !== 'identity');
  result.host_permissions = result.host_permissions.filter(host => !VAULT_ONLY_HOSTS.includes(host));
  delete result.optional_host_permissions;
  delete result.oauth2;
  delete result.key;
  const csp = result.content_security_policy?.extension_pages;
  if (csp) {
    result.content_security_policy.extension_pages = csp.replace(/\s+https:\/\/api\.pwnedpasswords\.com/g, '');
    if (!/worker-src 'self'/.test(result.content_security_policy.extension_pages)) {
      throw new Error('The store build needs worker-src for on-device PDF reading.');
    }
  }
  if (!result.icons?.['128']) throw new Error('The store build needs a 128 px icon in manifest.json.');
  return result;
}

export function storePanelHtml(html) {
  if (!html.includes(VAULT_LINK)) {
    throw new Error('panel.html no longer contains the vault link this build removes; update nexus-store-build.mjs.');
  }
  return html.replace(VAULT_LINK, '');
}

function assertNoVault(entries) {
  for (const [name, content] of Object.entries(entries)) {
    if (VAULT_FILES.some(file => name.endsWith(file))) throw new Error(`Vault file in store build: ${name}`);
    if (/\.(html|js|json)$/.test(name) && /vault\.html|vault\.js|pwnedpasswords/.test(Buffer.from(content).toString())) {
      throw new Error(`Store build still refers to the vault: ${name}`);
    }
  }
}

async function readRegular(file, label) {
  const metadata = await fs.lstat(file);
  if (!metadata.isFile() || metadata.isSymbolicLink()) throw new Error(`Store build source must be a regular file: ${label}`);
  return fs.readFile(file);
}

// Returns ZIP entries with manifest.json at the root, as the Chrome Web Store expects.
export async function collectStoreFiles(projectRoot) {
  const entries = {};
  for (const file of STORE_EXTENSION_FILES) {
    const source = `nexus-public/extension/${file}`;
    let content = await readRegular(path.join(projectRoot, source), source);
    if (file === 'manifest.json') {
      content = Buffer.from(`${JSON.stringify(storeManifest(JSON.parse(content.toString())), null, 2)}\n`);
    } else if (file === 'panel.html') {
      content = Buffer.from(storePanelHtml(content.toString()));
    }
    entries[file] = new Uint8Array(content);
  }
  for (const [source, destination] of VENDOR_FILES) {
    entries[destination] = new Uint8Array(await readRegular(path.join(projectRoot, source), source));
  }
  assertNoVault(entries);
  return entries;
}
