// Copies the shared signature placement code into the Apps Script add-on,
// which cannot import ES modules. Run after changing signature-layout.js:
//   node scripts/build-signer-addon.mjs
import { readFile, writeFile } from 'node:fs/promises';

export async function renderLayoutHtml(root = new URL('..', import.meta.url)) {
  const source = await readFile(new URL('nexus-public/extension/signature-layout.js', root), 'utf8');
  const script = source.replace(/^export function /gm, 'function ');
  return `<!-- Generated from nexus-public/extension/signature-layout.js by scripts/build-signer-addon.mjs. Do not edit. -->\n<script>\n${script}</script>\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const target = new URL('../workspace-addons/pdf-signer/Layout.html', import.meta.url);
  await writeFile(target, await renderLayoutHtml());
  console.log('Wrote workspace-addons/pdf-signer/Layout.html');
}
