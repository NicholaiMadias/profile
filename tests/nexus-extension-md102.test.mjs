import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');

test('Nexus Assist links to public MD-102 LMS without requesting credentials', () => {
  const popup = read('../nexus-public/extension/panel.html');
  const host = read('../nexus-public/extension/host-panel.html');
  const manifest = JSON.parse(read('../nexus-public/extension/manifest.json'));
  const expected = 'https://nicholai.online/academy/md-102';
  assert.ok(popup.includes(expected));
  assert.ok(host.includes(expected));
  assert.ok(popup.includes('Sign-in is optional'));
  assert.ok(popup.includes('rel="noopener noreferrer"'));
  assert.ok(!manifest.host_permissions.includes('https://nicholai.online/*'));
});
