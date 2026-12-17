// Copies the zip.js browser build used by Open Doors Unzip into
// public/unzip/vendor/zip. Run after updating @zip.js/zip.js:
//   node scripts/vendor-zipjs.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const projectRoot = path.resolve(import.meta.dirname, '..');
const packageDir = path.dirname(require.resolve('@zip.js/zip.js/package.json'));
const target = path.join(projectRoot, 'public', 'unzip', 'vendor', 'zip');
const files = [
  ['dist/zip-core-external.min.js', 'zip-core-external.min.js'],
  ['dist/zip-web-worker.js', 'zip-web-worker.js'],
  ['dist/zip-module.wasm', 'zip-module.wasm'],
  ['LICENSE', 'LICENSE'],
];

await fs.mkdir(target, { recursive: true });
for (const [from, to] of files) {
  await fs.copyFile(path.join(packageDir, from), path.join(target, to));
}
const { version } = JSON.parse(await fs.readFile(path.join(packageDir, 'package.json'), 'utf8'));
await fs.writeFile(
  path.join(target, 'VERSION'),
  `@zip.js/zip.js ${version} (BSD-3-Clause), copied by scripts/vendor-zipjs.mjs\n`
);
console.log(`Vendored zip.js ${version} into ${path.relative(projectRoot, target)}`);
