import { promises as fs } from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { collectNexusAssistFiles } from './nexus-package-files.mjs';

// A fixed timestamp keeps unchanged downloads byte-identical between builds.
const zipOptions = { level: 9, mtime: new Date(2000, 0, 1) };

const projectRoot = path.resolve(import.meta.dirname, '..');
const outputZip = path.join(
  projectRoot,
  'public',
  'downloads',
  'nexus-assistant-preview.zip'
);

async function addFile(zipEntries, sourcePath, zipPath) {
  const content = await fs.readFile(sourcePath);
  zipEntries[zipPath.replaceAll('\\', '/')] = new Uint8Array(content);
}

async function packageNexusOs() {
  const source = path.join(projectRoot, 'nexus-os');
  const entries = {};
  const files = [
    'README.md',
    'backend/agent_server.py', 'backend/Dockerfile',
    'extension/manifest.json', 'extension/content.js',
    'extension/index.html', 'extension/client.js', 'extension/style.css',
  ];
  for (const file of files) {
    await addFile(entries, path.join(source, file), file);
  }
  await fs.writeFile(
    path.join(path.dirname(outputZip), 'nexus-os-preview.zip'),
    Buffer.from(zipSync(entries, zipOptions))
  );

  // Keep generated files outside the tracked legacy Tools directory,
  // without creating a case-only twin on Windows or macOS.
  const publicTools = path.join(projectRoot, 'public', 'nexus-preview');
  const assets = path.join(publicTools, 'nexus-os-assets');
  await fs.mkdir(assets, { recursive: true });
  const html = await fs.readFile(path.join(source, 'extension', 'index.html'), 'utf8');
  await fs.writeFile(
    path.join(publicTools, 'nexus-os.html'),
    html.replace('href="style.css"', 'href="/nexus-preview/nexus-os-assets/style.css"')
      .replace('src="client.js"', 'src="/nexus-preview/nexus-os-assets/client.js"')
  );
  for (const file of ['style.css', 'client.js']) {
    await fs.copyFile(path.join(source, 'extension', file), path.join(assets, file));
  }
}

async function copyPdfJsForDemo() {
  const destination = path.join(projectRoot, 'public', 'nexus-pdf-reader');
  await fs.mkdir(destination, { recursive: true });
  await fs.copyFile(
    path.join(projectRoot, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
    path.join(destination, 'pdf.worker.min.mjs'),
  );
  await fs.copyFile(
    path.join(projectRoot, 'node_modules/pdfjs-dist/LICENSE'),
    path.join(destination, 'pdfjs.LICENSE'),
  );
}

async function run() {
  await copyPdfJsForDemo();
  const zipEntries = await collectNexusAssistFiles(projectRoot);

  const zipped = zipSync(zipEntries, zipOptions);
  await fs.mkdir(path.dirname(outputZip), { recursive: true });
  await fs.writeFile(outputZip, Buffer.from(zipped));
  await packageNexusOs();
  console.log(`Created ${outputZip} and Nexus OS preview`);
}

run().catch((error) => {
  console.error('Failed to package Nexus preview:', error);
  process.exitCode = 1;
});
