#!/usr/bin/env node
// Local static server + envelope API for Open Doors PDF Signer.
// Serves public/ and handles /api/pdf-signer without Google or Microsoft setup.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateEncryptionKey } from '../lib/pdf-signer/crypto.mjs';
import { handleArcadeRequest } from '../lib/arcade/handler.mjs';
import { createArcadeRuntime } from '../lib/arcade/runtime.mjs';
import { handlePdfSignerRequest } from '../lib/pdf-signer/handler.mjs';
import { createRuntime } from '../lib/pdf-signer/runtime.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const publicDir = join(root, 'public');
const port = Number(process.env.PORT || 8080);

if (!process.env.PDF_SIGNER_ENCRYPTION_KEY) {
  process.env.PDF_SIGNER_ENCRYPTION_KEY = generateEncryptionKey();
}
process.env.PDF_SIGNER_ALLOW_FS = '1';
process.env.PDF_SIGNER_DATA_DIR ||= join(root, '.pdf-signer-data');
process.env.PDF_SIGNER_CRON_SECRET ||= 'local-dev-cleanup';

const runtime = createRuntime(process.env);
const arcadeRuntime = createArcadeRuntime(process.env);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};

function safeFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const cleaned = normalize(decoded).replace(/^(\.\.[/\\])+/, '');
  const candidates = [];
  if (cleaned.endsWith('/')) candidates.push(join(publicDir, cleaned, 'index.html'));
  else {
    candidates.push(join(publicDir, cleaned));
    candidates.push(join(publicDir, `${cleaned}.html`));
    candidates.push(join(publicDir, cleaned, 'index.html'));
  }
  return candidates;
}

async function serveStatic(req, res) {
  for (const file of safeFile(new URL(req.url, 'http://localhost').pathname)) {
    if (!file.startsWith(publicDir)) continue;
    try {
      const info = await stat(file);
      if (!info.isFile()) continue;
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
      res.end(body);
      return;
    } catch {
      /* try next */
    }
  }
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname === '/api/arcade' || url.pathname.startsWith('/api/arcade/') || url.pathname === '/api/pdf-signer' || url.pathname.startsWith('/api/pdf-signer/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks);
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (typeof value === 'string') headers.set(key, value);
      }
      const request = new Request(url, {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
      });
      const response = url.pathname.startsWith('/api/arcade')
        ? await handleArcadeRequest(request, arcadeRuntime)
        : await handlePdfSignerRequest(request, runtime);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    await serveStatic(req, res);
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(error.message || 'Server error');
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`PDF Signer local demo: http://127.0.0.1:${port}/pdf-signer`);
  console.log(`Envelope API ready: ${runtime.ready} (${runtime.storeKind || runtime.reason})`);
});
