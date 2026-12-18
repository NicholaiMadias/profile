import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NEXUS_ASSIST_FILES } from '../scripts/nexus-package-files.mjs';
import { STORE_EXTENSION_FILES } from '../scripts/nexus-store-build.mjs';

const root = new URL('../nexus-public/extension/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');

test('Nexus AI panel links to both file tools', () => {
  const panel = read('panel.html');
  assert.match(panel, /href="signature\.html"/);
  assert.match(panel, /href="unzip\/unzip\.html"/);
  assert.equal(JSON.parse(read('manifest.json')).name, 'Nexus AI');
});

test('every Unzip file is packaged', () => {
  const packaged = new Set(NEXUS_ASSIST_FILES.map(([source]) => source));
  for (const entry of readdirSync(new URL('unzip/', root), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const folder = entry.parentPath.replaceAll('\\', '/').split('/extension/')[1].replace(/\/$/, '');
    assert.ok(packaged.has(`nexus-public/extension/${folder}/${entry.name}`), `${entry.name} is not packaged`);
    assert.ok(STORE_EXTENSION_FILES.includes(`${folder.replace(/^extension\//, '')}/${entry.name}`), `${entry.name} is not in the store build`);
  }
});

test('Unzip loads no remote or evaluated code', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.doesNotMatch(manifest.content_security_policy.extension_pages, /'unsafe-eval'|script-src[^;]*https:/);
  for (const file of ['app.js', 'archive.js', 'drive.js', 'config.js']) assert.doesNotMatch(read(`unzip/js/${file}`), /apis\.google\.com|accounts\.google\.com/);
  assert.doesNotMatch(read('unzip/unzip.html'), /<script(?![^>]*src=)|src="https?:/);
  assert.doesNotMatch(read('unzip/vendor/rar-worker.js'), /new Function|\beval\(/);
});
