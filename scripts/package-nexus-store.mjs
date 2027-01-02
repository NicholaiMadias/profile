import { promises as fs } from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { collectStoreFiles } from './nexus-store-build.mjs';
import { zipOptions } from './verify-nexus-release.mjs';

// Writes dist/nexus-assist-store-<version>.zip for upload to the Chrome Web Store.
// Not part of the site build; run with `npm run package:nexus-store`.
const projectRoot = path.resolve(import.meta.dirname, '..');
const entries = await collectStoreFiles(projectRoot);
const { version } = JSON.parse(Buffer.from(entries['manifest.json']).toString());
const output = path.join(projectRoot, 'dist', `nexus-assist-store-${version}.zip`);
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, Buffer.from(zipSync(entries, zipOptions)));
console.log(`Created ${path.relative(projectRoot, output)} (${Object.keys(entries).length} files)`);
