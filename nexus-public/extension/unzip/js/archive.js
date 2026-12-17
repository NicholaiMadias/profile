import { CONFIG } from './config.js';
import { ZipReader, ZipWriter, Reader, BlobReader, BlobWriter, TextReader, configure } from '../vendor/zip.min.js';

// Browser extensions may not start workers from blob: URLs, so there the main thread does the work.
configure({ chunkSize: 512 * 1024, maxWorkers: 4, useWebWorkers: CONFIG.edition !== 'extension' });

export class ArchiveError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const MB = 1024 * 1024;

// Every source (a local file or a Drive file) exposes: name, size, read(offset, length), blob(onProgress).
export class LocalSource {
  constructor(file) { this.file = file; this.name = file.name; this.size = file.size; }
  async read(o, n) { return new Uint8Array(await this.file.slice(o, o + n).arrayBuffer()); }
  async blob() { return this.file; }
}

// Fetches aligned blocks and keeps the last few, so listing a huge ZIP only reads its index.
class CachedReader extends Reader {
  constructor(source) { super(); this.source = source; this.size = source.size; this.blocks = new Map(); this.B = 2 * MB; }
  block(i) {
    let p = this.blocks.get(i);
    if (p) this.blocks.delete(i);
    else {
      p = this.source.read(i * this.B, Math.min(this.B, this.size - i * this.B));
      p.catch(() => this.blocks.delete(i));
    }
    this.blocks.set(i, p);
    if (this.blocks.size > 12) this.blocks.delete(this.blocks.keys().next().value);
    return p;
  }
  async readUint8Array(offset, length) {
    length = Math.max(0, Math.min(length, this.size - offset));
    const out = new Uint8Array(length);
    if (!length) return out;
    const a = Math.floor(offset / this.B), b = Math.floor((offset + length - 1) / this.B);
    const parts = await Promise.all(Array.from({ length: b - a + 1 }, (_, k) => this.block(a + k)));
    parts.forEach((part, k) => {
      const start = (a + k) * this.B;
      const from = Math.max(offset, start), to = Math.min(offset + length, start + part.length);
      out.set(part.subarray(from - start, to - start), from - offset);
    });
    return out;
  }
}

// Archive paths are untrusted: drop "..", drive letters, control and text-direction characters.
export function cleanPath(raw) {
  const parts = String(raw).replace(/\\/g, '/').replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .split('/').map(s => s.trim()).filter(s => s && s !== '.' && s !== '..');
  if (/^[a-z]:$/i.test(parts[0] || '')) parts.shift();
  return parts.join('/');
}

const JUNK = /(^|\/)(__MACOSX(\/|$)|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i;
const PROGRAM = /\.(exe|msi|msix|scr|com|bat|cmd|ps1|vbs|vbe|jse?|wsf|wsh|hta|lnk|jar|apk|dmg|pkg|app|command|reg|cpl|dll|iso|docm|xlsm|pptm)$/i;

function normalise(list) {
  const seen = new Set(), files = [], dirs = [];
  for (const e of list) {
    let path = cleanPath(e.path);
    if (e.dir) { if (path) dirs.push({ path, junk: JUNK.test(path + '/') }); continue; }
    if (!path) path = 'unnamed file';
    if (seen.has(path)) {
      const m = /^(.*?)(\.[^./]+)?$/s.exec(path);
      let n = 2; while (seen.has(`${m[1]} (${n})${m[2] || ''}`)) n++;
      path = `${m[1]} (${n})${m[2] || ''}`;
    }
    seen.add(path);
    files.push({ ...e, path, name: path.slice(path.lastIndexOf('/') + 1), junk: JUNK.test(path), program: PROGRAM.test(path), id: files.length });
  }
  return { files, dirs };
}

function kind(head, name) {
  const at = (o, ...b) => b.every((v, i) => head[o + i] === v);
  const str = (o, s) => at(o, ...[...s].map(c => c.charCodeAt(0)));
  if (at(0, 0x50, 0x4b) && [3, 5, 7].includes(head[2])) return 'ZIP';
  if (str(0, 'Rar!')) return 'RAR';
  if (at(0, 0x37, 0x7a, 0xbc, 0xaf)) return '7z';
  if (at(0, 0x1f, 0x8b)) return 'GZ';
  if (str(0, 'BZh')) return 'BZ2';
  if (at(0, 0xfd, 0x37, 0x7a, 0x58, 0x5a)) return 'XZ';
  if (at(0, 0x28, 0xb5, 0x2f, 0xfd)) return 'ZST';
  if (str(257, 'ustar') || /\.tar$/i.test(name)) return 'TAR';
  if (/\.(zip|zipx|jar|epub|cbz)$/i.test(name)) return 'ZIP';
  return null;
}

export async function openArchive(source, { onProgress, askPassword } = {}) {
  if (!source.size) throw new ArchiveError('empty', 'This file is empty, so there is nothing to open.');
  const head = await source.read(0, Math.min(512, source.size));
  const type = kind(head, source.name);
  if (!type) throw new ArchiveError('type', 'This doesn’t look like an archive. You can open ZIP, RAR, 7z, TAR, GZ, BZ2 and XZ files.');
  if (type === 'ZIP') return openZip(source);
  if (type === 'RAR') return openRar(source, onProgress, askPassword);
  return openOther(source, type, onProgress);
}

async function openZip(source) {
  const reader = new ZipReader(new CachedReader(source), { checkSignature: true, filenameValidation: 'tolerant' });
  let raw;
  try { raw = await reader.getEntries(); } catch (e) {
    if (e.code || e.status) throw e;
    throw new ArchiveError('damaged', 'This ZIP is damaged or incomplete. Try downloading or copying the original again.');
  }
  const { files, dirs } = normalise(raw.map(e => ({
    path: e.filename, dir: e.directory, size: e.uncompressedSize, packed: e.compressedSize,
    date: e.lastModDate, encrypted: e.encrypted, raw: e,
  })));
  let password;
  return {
    type: 'ZIP', files, dirs, encrypted: files.some(f => f.encrypted),
    needsPassword: f => f.encrypted && password === undefined,
    async tryPassword(pw) {
      const probe = files.filter(f => f.encrypted).sort((a, b) => a.packed - b.packed)[0];
      try { await probe.raw.getData(new BlobWriter(), { password: pw }); } catch (e) {
        if (e.status || e.code === 'auth') throw e;
        return false;
      }
      password = pw; return true;
    },
    async read(f, { onProgress, signal } = {}) {
      try {
        return await f.raw.getData(new BlobWriter(), { password: f.encrypted ? password : undefined, signal, onprogress: n => { onProgress?.(n); } });
      } catch (e) {
        if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
        if (e.status || e.code) throw e;
        if (/password/i.test(e.message)) throw new ArchiveError('password', 'The password doesn’t match this file.');
        if (/compression|not supported/i.test(e.message)) throw new ArchiveError('method', 'This file uses a compression method we can’t open yet.');
        throw new ArchiveError('damaged', 'This file is damaged inside the ZIP.');
      }
    },
    async prepare() {},
    close() { reader.close().catch(() => {}); },
  };
}

async function openRar(source, onProgress, askPassword) {
  const blob = await source.blob(onProgress);
  const worker = new Worker(new URL('../vendor/rar-worker.js', import.meta.url));
  const waiting = new Map(); let n = 0, password = '', dead = false;
  const stop = () => { dead = true; worker.terminate(); for (const w of waiting.values()) w.reject(new ArchiveError('closed', 'This archive was closed.')); waiting.clear(); };
  worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w?.reject(Object.assign(new Error(m.detail), { reason: m.error })) : w?.resolve(m.ok); };
  worker.onerror = () => { for (const w of waiting.values()) w.reject(Object.assign(new Error('worker'), { reason: 'ERAR_UNKNOWN' })); waiting.clear(); };
  const call = (op, args, move) => new Promise((resolve, reject) => { if (dead) return reject(new ArchiveError('closed', 'This archive was closed.')); const id = ++n; waiting.set(id, { resolve, reject }); worker.postMessage({ id, op, ...args }, move || []); });
  const explain = r => r === 'ERAR_EOPEN' ? new ArchiveError('split', 'This RAR is one part of a set. Archives split into several files can’t be opened yet.')
    : r === 'REFERENCE' ? new ArchiveError('link', 'It’s stored as a link to another copy in this RAR, which we can’t follow yet.')
    : r === 'ERAR_NO_MEMORY' ? new ArchiveError('memory', 'This file is too large to unpack in the browser.')
    : new ArchiveError('damaged', 'This RAR file is damaged or incomplete.');
  const needs = r => r === 'ERAR_MISSING_PASSWORD' || r === 'ERAR_BAD_PASSWORD';

  let found;
  try {
    const bytes = await blob.arrayBuffer();
    await call('open', { data: bytes }, [bytes]);
    try { found = await call('list', { password }); } catch (e) {
      if (!needs(e.reason)) throw e;
      // Even the file names are encrypted, so ask before showing anything.
      const ok = await askPassword(async pw => { try { found = await call('list', { password: pw }); password = pw; return true; } catch { return false; } });
      if (!ok) throw new DOMException('Cancelled', 'AbortError');
    }
  } catch (e) { stop(); throw e.reason ? explain(e.reason) : e; }

  const { files, dirs } = normalise(found.files.map((e, key) => ({ ...e, key, date: e.time ? new Date(e.time.slice(0, 19)) : null })));
  let unlocked = Boolean(password); const ready = new Map();
  return {
    type: 'RAR', files, dirs, encrypted: files.some(f => f.encrypted), cut: found.cut,
    needsPassword: f => f.encrypted && !unlocked,
    async tryPassword(pw) {
      const probe = files.filter(f => f.encrypted).sort((a, b) => a.size - b.size)[0];
      const r = await call('extract', { password: pw, want: [probe.key] });
      if (!r.out.length) return false;
      password = pw; return unlocked = true;
    },
    async prepare(list) {
      const want = list.map(f => f.key).filter(k => !ready.has(k));
      if (want.length > 1) for (const [k, b] of (await call('extract', { password, want })).out) ready.set(k, b);
    },
    async read(f, { signal } = {}) {
      signal?.throwIfAborted();
      if (ready.has(f.key)) return ready.get(f.key);
      const r = await call('extract', { password, want: [f.key] });
      if (!r.out.length) throw needs(r.error) ? new ArchiveError('password', 'The password doesn’t match this file.') : explain(r.error);
      return r.out[0][1];
    },
    close: stop,
  };
}

async function openOther(source, type, onProgress) {
  const { Archive } = await import('../vendor/libarchive.js');
  Archive.init({ workerUrl: new URL('../vendor/worker-bundle.js', import.meta.url) });
  const blob = await source.blob(onProgress);
  const fail = () => new ArchiveError('damaged', `This ${type} file is damaged, incomplete, or uses a feature we can’t open yet.`);
  const start = async () => Archive.open(blob instanceof File ? blob : new File([blob], source.name));

  let arc, listed = [];
  try { arc = await start(); listed = await arc.client.listFiles(); } catch { listed = []; }
  const cut = listed.some(e => e.type === 'ERROR');
  listed = listed.filter(e => e.type === 'FILE' || e.type === 'DIR');
  if (!listed.length) {
    arc?.close();
    if (type === 'GZ') return openGzip(source, blob, fail);
    throw fail();
  }
  let locked = null;
  try { locked = await arc.client.hasEncryptedData(); } catch {}
  if (locked) { arc.close(); throw new ArchiveError('locked', `This ${type} file has a password. We can open password-protected ZIP and RAR files, but not ${type} ones yet.`); }

  const { files, dirs } = normalise(listed.map(e => ({
    path: e.path, dir: e.type !== 'FILE', size: e.size, packed: null,
    date: e.lastModified ? new Date(e.lastModified / 1e6) : null, encrypted: false, key: e.path,
  })));
  let all = null, queue = Promise.resolve();
  const one = f => (queue = queue.catch(() => {}).then(async () => {
    const r = await arc.client.extractSingleFile(f.key);
    return new Blob([r.fileData]);
  }));
  return {
    type, files, dirs, cut, encrypted: false, needsPassword: () => false,
    // Solid archives are slow to read one file at a time, so larger jobs unpack once.
    async prepare(list) {
      if (all || list.length < 4) return;
      const map = new Map();
      try {
        for (const r of await arc.client.extractFiles()) if (r.type === 'FILE') map.set(r.path, new Blob([r.fileData]));
      } catch { return; } // part of it is damaged: read files one by one so the good ones still come out
      all = map;
    },
    async read(f, { signal } = {}) {
      signal?.throwIfAborted();
      const b = all ? all.get(f.key) : await one(f).catch(() => { throw fail(); });
      if (!b) throw fail();
      return b;
    },
    close() { arc.close(); },
  };
}

// A lone .gz holds one file and no listing.
async function openGzip(source, blob, fail) {
  let out;
  try { out = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); } catch { throw fail(); }
  const { files, dirs } = normalise([{ path: source.name.replace(/\.gz$/i, '') || 'file', dir: false, size: out.size, packed: source.size, date: null, encrypted: false }]);
  return { type: 'GZ', files, dirs, encrypted: false, needsPassword: () => false, async prepare() {}, read: async () => out, close() {} };
}

export async function makeZip(items, onFile) {
  const w = new ZipWriter(new BlobWriter('application/zip'));
  for (const { path, get, date } of items) {
    onFile?.(path);
    await w.add(path, new BlobReader(await get()), date ? { lastModDate: date } : {});
  }
  return w.close();
}

export async function sampleArchive() {
  const w = new ZipWriter(new BlobWriter('application/zip'));
  const svg = (a, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640"><rect width="960" height="640" fill="${a}"/><circle cx="690" cy="210" r="92" fill="#ffc93c"/><path d="M0 470 260 260 470 440 640 320 960 520V640H0Z" fill="${b}"/></svg>`;
  const t = (p, s) => w.add(p, new TextReader(s), { lastModDate: new Date(2026, 10, 14, 9, 30) });
  await t('Read me first.txt', 'This is a sample archive.\n\nClick any file to look at it. Tick the ones you want, then save them.\n');
  await t('Photos/Hillside morning.svg', svg('#9fd3dc', '#075e66'));
  await t('Photos/Hillside evening.svg', svg('#f2a38c', '#5a2b45'));
  await t('Planning/Supply list.csv', 'Item,Quantity,Needed by\nWater filters,12,Jan 15\nSolar lanterns,30,Jan 15\nNotebooks,80,Feb 1\n');
  await t('Planning/Schedule.md', '# Week one\n\n- Monday: arrive and unpack\n- Tuesday: first class\n- Wednesday: open house\n');
  await t('Planning/2025/Last year notes.txt', 'Order the lanterns earlier next time.\n');
  return new File([await w.close()], 'Sample archive.zip', { type: 'application/zip' });
}
