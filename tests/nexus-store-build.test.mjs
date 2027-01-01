import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  collectStoreFiles, STORE_EXTENSION_FILES, storeManifest, storePanelHtml, VAULT_FILES,
} from '../scripts/nexus-store-build.mjs';

const root = path.resolve(import.meta.dirname, '..');
const read = file => fs.readFile(path.join(root, file), 'utf8');

test('store manifest drops vault-only permissions and keeps the rest', async () => {
  const source = JSON.parse(await read('nexus-public/extension/manifest.json'));
  const store = storeManifest(source);
  assert.ok(!store.permissions.includes('identity'));
  assert.equal(store.optional_host_permissions, undefined);
  assert.ok(!store.host_permissions.some(host => host.includes('pwnedpasswords')));
  assert.doesNotMatch(store.content_security_policy.extension_pages, /pwnedpasswords/);
  assert.match(store.content_security_policy.extension_pages, /^script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; object-src 'none'; connect-src /);
  assert.doesNotMatch(store.description, /vault|password/i);
  assert.ok(store.description.length <= 132, 'Chrome Web Store summary limit');
  assert.deepEqual(store.permissions, ['storage', 'activeTab', 'scripting', 'sidePanel']);
  assert.equal(store.version, source.version);
  assert.equal(store.icons['128'], 'icons/icon128.png');
  // The source manifest is not changed.
  assert.ok(source.permissions.includes('identity'));
});

test('store manifest refuses a build without a 128 px icon', () => {
  assert.throws(() => storeManifest({ permissions: [], host_permissions: [] }), /128 px icon/);
});

test('store panel removes the vault link and fails loudly if it moves', async () => {
  const html = await read('nexus-public/extension/panel.html');
  const store = storePanelHtml(html);
  assert.doesNotMatch(store, /vault/i);
  assert.match(store, /signature\.html/);
  assert.throws(() => storePanelHtml('<p>no link</p>'), /vault link/);
});

test('icons exist as PNG files of the declared sizes', async () => {
  for (const size of [16, 32, 48, 128]) {
    const png = await fs.readFile(path.join(root, `nexus-public/extension/icons/icon${size}.png`));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test('store build contains only listed files and no vault', async () => {
  const fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'nexus-store-'));
  try {
    for (const file of [...STORE_EXTENSION_FILES, ...VAULT_FILES]) {
      const target = path.join(fixture, 'nexus-public/extension', file);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(path.join(root, 'nexus-public/extension', file), target);
    }
    for (const file of ['pdf-lib.min.js', 'LICENSE.md']) {
      const target = path.join(fixture, 'node_modules/pdf-lib', file === 'LICENSE.md' ? file : `dist/${file}`);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, `fixture ${file}`);
    }
    for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs', 'LICENSE']) {
      const target = path.join(fixture, 'node_modules/pdfjs-dist', file === 'LICENSE' ? file : `build/${file}`);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, `fixture ${file}`);
    }
    const entries = await collectStoreFiles(fixture);
    assert.deepEqual(Object.keys(entries).sort(), [
      ...STORE_EXTENSION_FILES, 'vendor/pdf-lib.LICENSE.md', 'vendor/pdf-lib.min.js',
      'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs', 'vendor/pdfjs.LICENSE',
    ].sort());
    for (const name of Object.keys(entries)) assert.doesNotMatch(name, /vault/);
    const manifest = JSON.parse(Buffer.from(entries['manifest.json']).toString());
    assert.ok(!manifest.permissions.includes('identity'));
    // Every page and script the manifest or pages load is in the build.
    for (const page of ['panel.html', 'signature.html', 'host-panel.html']) {
      const html = Buffer.from(entries[page]).toString();
      for (const [, ref] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|html))"/g)) {
        assert.ok(entries[ref], `${page} refers to ${ref}, which is missing from the store build`);
      }
    }
    for (const icon of Object.values(manifest.icons)) assert.ok(entries[icon], icon);
    assert.ok(entries[manifest.background.service_worker]);
    assert.ok(entries[manifest.side_panel.default_path]);
  } finally {
    await fs.rm(fixture, { recursive: true, force: true });
  }
});
