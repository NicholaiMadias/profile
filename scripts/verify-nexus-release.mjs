import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectNexusAssistFiles } from './nexus-package-files.mjs';
import { collectStoreFiles } from './nexus-store-build.mjs';

// Byte identity, not merely a matching manifest version, is the release gate.
export const zipOptions = { level: 9, mtime: new Date(2000, 0, 1) };
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export function assertArchiveIdentity(actual, expected) {
  const actualSha256 = sha256(actual);
  const expectedSha256 = sha256(expected);
  if (!Buffer.from(actual).equals(Buffer.from(expected))) {
    throw new Error('Release ZIP differs from the intended build. Expected SHA-256 ' +
      expectedSha256 + '; actual SHA-256 ' + actualSha256);
  }
  return { sha256: actualSha256, bytes: actual.length };
}

export async function assertLockedVersions(projectRoot) {
  const readJson = async file => JSON.parse(await fs.readFile(file, 'utf8'));
  const lock = await readJson(path.join(projectRoot, 'package-lock.json'));
  const versions = {};
  for (const name of ['fflate', 'pdf-lib', 'pdfjs-dist']) {
    const relative = 'node_modules/' + name;
    const expected = lock.packages?.[relative]?.version;
    const installed = (await readJson(path.join(projectRoot, relative, 'package.json'))).version;
    if (!expected || installed !== expected) throw new Error(name + ': installed version does not match package-lock.json; run npm ci.');
    versions[name] = installed;
  }
  return versions;
}

export async function verifyRelease(kind, archivePath, projectRoot, zip) {
  if (!['preview', 'store'].includes(kind)) throw new Error('Expected kind: preview or store.');
  const entries = await (kind === 'preview' ? collectNexusAssistFiles : collectStoreFiles)(projectRoot);
  const manifestPath = kind === 'preview' ? 'extension/manifest.json' : 'manifest.json';
  const { name, version } = JSON.parse(Buffer.from(entries[manifestPath]).toString());
  const actual = await fs.readFile(archivePath);
  const expected = zip(entries, zipOptions);
  return { kind, name, version, files: Object.keys(entries).length, ...assertArchiveIdentity(actual, expected) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const [kind, archive] = process.argv.slice(2);
    if (!archive) throw new Error('Usage: npm run verify:nexus -- preview|store PATH_TO_ZIP');
    const { zipSync } = await import('fflate');
    const root = path.resolve(import.meta.dirname, '..');
    const dependencies = await assertLockedVersions(root);
    const result = await verifyRelease(kind, path.resolve(archive), root, zipSync);
    console.log(JSON.stringify({ ...result, dependencies }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
