import assert from 'node:assert/strict';
import test from 'node:test';
import { assertArchiveIdentity, zipOptions, verifyRelease } from '../scripts/verify-nexus-release.mjs';

test('release checker accepts byte-identical archives and reports digest and length', () => {
  const input = Buffer.from('abc');
  assert.deepEqual(assertArchiveIdentity(input, Buffer.from(input)), {
    sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    bytes: 3,
  });
});

test('release checker fails on same-length changes and extra data', () => {
  assert.throws(() => assertArchiveIdentity(Buffer.from('abd'), Buffer.from('abc')), /differs.*Expected SHA-256.*actual SHA-256/);
  assert.throws(() => assertArchiveIdentity(Buffer.from('abcd'), Buffer.from('abc')), /differs/);
});

test('archive timestamps and compression are deterministic; unknown kind fails closed', async () => {
  assert.equal(zipOptions.mtime.getFullYear(), 2000);
  assert.equal(zipOptions.level, 9);
  await assert.rejects(verifyRelease('other', 'absent.zip', '.', () => {}), /Expected kind/);
});

test('locked dependency assertion refuses version drift', async () => {
  const { assertLockedVersions } = await import('../scripts/verify-nexus-release.mjs');
  const { mkdtemp, mkdir, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const root = await mkdtemp(join(tmpdir(), 'nexus-release-lock-'));
  try {
    const packages = {};
    for (const name of ['fflate', 'pdf-lib', 'pdfjs-dist']) {
      const relative = 'node_modules/' + name;
      packages[relative] = { version: '1.0.0' };
      await mkdir(join(root, relative), { recursive: true });
      await writeFile(join(root, relative, 'package.json'), JSON.stringify({ version: '1.0.0' }));
    }
    await writeFile(join(root, 'package-lock.json'), JSON.stringify({ packages }));
    assert.deepEqual(await assertLockedVersions(root), { fflate: '1.0.0', 'pdf-lib': '1.0.0', 'pdfjs-dist': '1.0.0' });
    await writeFile(join(root, 'node_modules/pdfjs-dist/package.json'), JSON.stringify({ version: '1.0.1' }));
    await assert.rejects(assertLockedVersions(root), /pdfjs-dist: installed version does not match/);
  } finally { await rm(root, { recursive: true, force: true }); }
});
