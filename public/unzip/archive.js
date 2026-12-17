// Open Doors Unzip: archive core.
//
// Framework-free ES module shared by the web app, the Google Drive
// integration and (later) the Nexus AI extension. The zip library is
// passed in, so the browser can use the vendored zip.js build and the
// tests can use the npm package.
//
// Everything here runs on the user's device. Nothing is sent anywhere.

export const DEFAULT_LIMITS = Object.freeze({
  // Most entries a single archive may list before we refuse to open it.
  maxEntries: 20000,
  // Largest single file we will extract into memory (bytes).
  maxEntryBytes: 2 * 1024 ** 3,
  // Largest total of all files we will extract in one run (bytes).
  maxTotalBytes: 8 * 1024 ** 3,
  // An entry that expands more than this many times over is treated as
  // a possible "zip bomb" once it is also larger than bombMinBytes.
  maxRatio: 1000,
  bombMinBytes: 50 * 1024 ** 2,
  // Largest text file shown in the preview pane (bytes).
  maxPreviewBytes: 2 * 1024 ** 2,
});

export class ArchiveError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = 'ArchiveError';
    this.code = code;
    Object.assign(this, details);
  }
}

export const ERRORS = Object.freeze({
  NOT_A_ZIP: 'NOT_A_ZIP',
  TOO_MANY_ENTRIES: 'TOO_MANY_ENTRIES',
  PASSWORD_REQUIRED: 'PASSWORD_REQUIRED',
  WRONG_PASSWORD: 'WRONG_PASSWORD',
  TOO_LARGE: 'TOO_LARGE',
  SUSPICIOUS_RATIO: 'SUSPICIOUS_RATIO',
  UNSUPPORTED: 'UNSUPPORTED',
  CORRUPT: 'CORRUPT',
  CANCELLED: 'CANCELLED',
});

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/**
 * Turn an entry name from inside a zip into a safe relative path.
 * Removes absolute roots, drive letters, "." and ".." segments and control
 * characters so a crafted archive can never write outside the folder it is
 * extracted into ("zip slip"). Returns segments, never an empty one.
 */
export function safePathSegments(rawName) {
  const name = String(rawName ?? '')
    .replace(CONTROL_CHARS, '')
    .replace(/\\/g, '/')
    .replace(/^[a-zA-Z]:/, '');
  const out = [];
  for (let part of name.split('/')) {
    part = part.trim();
    if (!part || part === '.') continue;
    if (part === '..') {
      out.pop();
      continue;
    }
    // Trailing dots and spaces are dropped by Windows; keep names portable.
    part = part.replace(/[. ]+$/, '') || '_';
    if (WINDOWS_RESERVED.test(part)) part = `_${part}`;
    if (part.length > 255) part = part.slice(0, 255);
    out.push(part);
  }
  return out;
}

export function safePath(rawName) {
  return safePathSegments(rawName).join('/');
}

/** Archive file name without its extension, for the extraction folder. */
export function folderNameFor(archiveName) {
  const base = safePathSegments(archiveName).pop() || 'Archive';
  return base.replace(/\.(zip|jar|apk|epub|docx|xlsx|pptx|odt|ods|odp)$/i, '') || 'Archive';
}

const MIME_BY_EXT = {
  txt: 'text/plain', md: 'text/markdown', csv: 'text/csv', tsv: 'text/tab-separated-values',
  json: 'application/json', xml: 'application/xml', html: 'text/html', htm: 'text/html',
  css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', ts: 'text/plain',
  py: 'text/x-python', java: 'text/x-java', c: 'text/x-c', cpp: 'text/x-c++', h: 'text/x-c',
  cs: 'text/plain', go: 'text/plain', rs: 'text/plain', rb: 'text/plain', php: 'text/plain',
  sh: 'text/x-sh', ps1: 'text/plain', bat: 'text/plain', yml: 'text/yaml', yaml: 'text/yaml',
  ini: 'text/plain', cfg: 'text/plain', log: 'text/plain', sql: 'text/plain', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif', heic: 'image/heic',
  pdf: 'application/pdf', zip: 'application/zip', gz: 'application/gzip', '7z': 'application/x-7z-compressed',
  rar: 'application/vnd.rar', tar: 'application/x-tar',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  rtf: 'application/rtf', epub: 'application/epub+zip',
  ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
};

export function extensionOf(name) {
  const last = String(name).split('/').pop() || '';
  const dot = last.lastIndexOf('.');
  return dot > 0 ? last.slice(dot + 1).toLowerCase() : '';
}

export function mimeTypeFor(name) {
  return MIME_BY_EXT[extensionOf(name)] || 'application/octet-stream';
}

/** How the preview pane should show an entry: text, image, pdf, audio, video or none. */
export function previewKind(name) {
  const mime = mimeTypeFor(name);
  if (mime === 'image/svg+xml' || mime.startsWith('image/')) return mime === 'image/heic' ? 'none' : 'image';
  if (mime === 'application/pdf') return 'pdf';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime === 'video/mp4' || mime === 'video/webm') return 'video';
  if (mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml') return 'text';
  return 'none';
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

function mapZipError(zip, error) {
  if (error instanceof ArchiveError) return error;
  const message = error?.message || String(error);
  if (error?.name === 'AbortError' || message === zip.ERR_ABORTED) {
    return new ArchiveError(ERRORS.CANCELLED, 'Extraction was cancelled.');
  }
  if (message === zip.ERR_ENCRYPTED) {
    return new ArchiveError(ERRORS.PASSWORD_REQUIRED, 'This file is password protected.');
  }
  if (message === zip.ERR_INVALID_PASSWORD || message === zip.ERR_INVALID_AUTHENTICATION_CODE) {
    return new ArchiveError(ERRORS.WRONG_PASSWORD, 'That password did not work.');
  }
  if (
    message === zip.ERR_EOCDR_NOT_FOUND ||
    message === zip.ERR_CENTRAL_DIRECTORY_NOT_FOUND ||
    message === zip.ERR_BAD_FORMAT ||
    message === zip.ERR_LOCAL_FILE_HEADER_NOT_FOUND
  ) {
    return new ArchiveError(ERRORS.NOT_A_ZIP, 'This does not look like a zip file, or it is damaged.');
  }
  if (message === zip.ERR_INVALID_CRC32 || message === zip.ERR_INVALID_COMPRESSED_DATA) {
    return new ArchiveError(ERRORS.CORRUPT, 'This file inside the zip is damaged.');
  }
  if (
    message === zip.ERR_UNSUPPORTED_COMPRESSION ||
    message === zip.ERR_UNSUPPORTED_ENCRYPTION ||
    message === zip.ERR_SPLIT_ZIP_FILE ||
    message === zip.ERR_ENCRYPTED_CENTRAL_DIRECTORY
  ) {
    return new ArchiveError(ERRORS.UNSUPPORTED, 'This zip uses a format the app cannot read yet.', { cause: error });
  }
  return new ArchiveError(ERRORS.CORRUPT, message, { cause: error });
}

/**
 * Collects decompressed bytes and stops once a limit is passed, so a file
 * that lies about its size in the zip header still cannot fill memory.
 */
function cappedBlobStream(limit, type, onBytes) {
  const chunks = [];
  let total = 0;
  let resolveBlob;
  const done = new Promise((resolve) => {
    resolveBlob = resolve;
  });
  const stream = new WritableStream({
    write(chunk) {
      total += chunk.byteLength;
      if (total > limit) {
        throw new ArchiveError(ERRORS.TOO_LARGE, `A file in this zip is larger than ${formatBytes(limit)}.`);
      }
      chunks.push(chunk);
      onBytes?.(chunk.byteLength);
    },
    close() {
      resolveBlob(new Blob(chunks, { type }));
    },
  });
  return { stream, done, bytes: () => total };
}

/**
 * Open a zip archive.
 * @param zip   the zip.js module (vendored build or npm package)
 * @param data  Blob/File or Uint8Array holding the archive
 */
export async function openArchive(zip, data, options = {}) {
  const limits = { ...DEFAULT_LIMITS, ...options.limits };
  const reader =
    data instanceof Uint8Array ? new zip.Uint8ArrayReader(data) : new zip.BlobReader(data);
  const zipReader = new zip.ZipReader(reader, { useWebWorkers: options.useWebWorkers });
  let rawEntries;
  try {
    // Names are cleaned by safePathSegments() below, so archives with odd
    // names still open instead of failing outright.
    rawEntries = await zipReader.getEntries({ filenameValidation: 'tolerant' });
  } catch (error) {
    await zipReader.close().catch(() => {});
    throw mapZipError(zip, error);
  }
  if (rawEntries.length > limits.maxEntries) {
    await zipReader.close().catch(() => {});
    throw new ArchiveError(
      ERRORS.TOO_MANY_ENTRIES,
      `This zip lists ${rawEntries.length} items, more than the ${limits.maxEntries} the app opens at once.`
    );
  }

  const entries = [];
  const seen = new Set();
  rawEntries.forEach((raw, index) => {
    const segments = safePathSegments(raw.filename);
    if (!segments.length) return;
    let path = segments.join('/');
    // Two entries can sanitise to the same path; keep both.
    if (!raw.directory && seen.has(path)) {
      let n = 2;
      const dot = path.lastIndexOf('.');
      const stem = dot > path.lastIndexOf('/') ? path.slice(0, dot) : path;
      const ext = dot > path.lastIndexOf('/') ? path.slice(dot) : '';
      while (seen.has(`${stem} (${n})${ext}`)) n += 1;
      path = `${stem} (${n})${ext}`;
    }
    seen.add(path);
    const ratio = raw.compressedSize > 0 ? raw.uncompressedSize / raw.compressedSize : 0;
    entries.push({
      id: index,
      path,
      name: path.split('/').pop(),
      originalName: raw.filename,
      directory: Boolean(raw.directory),
      size: raw.uncompressedSize,
      compressedSize: raw.compressedSize,
      modified: raw.lastModDate instanceof Date && !Number.isNaN(raw.lastModDate.valueOf()) ? raw.lastModDate : null,
      encrypted: Boolean(raw.encrypted),
      encryption: raw.encrypted ? (raw.zipCrypto ? 'ZipCrypto' : 'AES') : null,
      suspicious: !raw.directory && raw.uncompressedSize > limits.bombMinBytes && ratio > limits.maxRatio,
      mimeType: raw.directory ? 'application/vnd.google-apps.folder' : mimeTypeFor(path),
      raw,
    });
  });

  const files = entries.filter((e) => !e.directory);
  const summary = {
    fileCount: files.length,
    folderCount: new Set([
      ...files.flatMap((e) => folderPathsOf(e.path)),
      ...entries.filter((e) => e.directory).flatMap((e) => [...folderPathsOf(e.path), e.path]),
    ]).size,
    totalSize: files.reduce((sum, e) => sum + (e.size || 0), 0),
    compressedSize: files.reduce((sum, e) => sum + (e.compressedSize || 0), 0),
    encrypted: files.some((e) => e.encrypted),
    suspicious: files.some((e) => e.suspicious),
  };

  let password = options.password || '';

  async function readEntry(entry, { type, signal, onBytes, passwordOverride } = {}) {
    if (entry.directory) throw new ArchiveError(ERRORS.UNSUPPORTED, 'Folders have no content to read.');
    if (entry.size > limits.maxEntryBytes) {
      throw new ArchiveError(ERRORS.TOO_LARGE, `${entry.name} is larger than ${formatBytes(limits.maxEntryBytes)}.`);
    }
    if (entry.suspicious && !options.allowSuspicious) {
      throw new ArchiveError(
        ERRORS.SUSPICIOUS_RATIO,
        `${entry.name} expands to ${formatBytes(entry.size)} from ${formatBytes(entry.compressedSize)}, which is a sign of a harmful zip.`
      );
    }
    const pw = passwordOverride ?? password;
    if (entry.encrypted && !pw) {
      throw new ArchiveError(ERRORS.PASSWORD_REQUIRED, 'This file is password protected.', { entry });
    }
    const sink = cappedBlobStream(limits.maxEntryBytes, type || entry.mimeType, onBytes);
    try {
      await entry.raw.getData(sink.stream, {
        password: entry.encrypted ? pw : undefined,
        signal,
        useWebWorkers: options.useWebWorkers,
        checkSignature: true,
      });
    } catch (error) {
      throw mapZipError(zip, error);
    }
    return sink.done;
  }

  return {
    entries,
    files,
    summary,
    limits,
    get hasPassword() {
      return Boolean(password);
    },
    setPassword(value) {
      password = value || '';
    },
    /**
     * Check a password against the smallest encrypted file, so a wrong one
     * is caught before a long extraction starts.
     */
    async verifyPassword(candidate) {
      const target = files.filter((e) => e.encrypted).sort((a, b) => a.size - b.size)[0];
      if (!target) return true;
      try {
        await readEntry(target, { passwordOverride: candidate });
        password = candidate;
        return true;
      } catch (error) {
        if (error.code === ERRORS.WRONG_PASSWORD || error.code === ERRORS.PASSWORD_REQUIRED) return false;
        throw error;
      }
    },
    readEntry,
    async readText(entry) {
      if (entry.size > limits.maxPreviewBytes) {
        throw new ArchiveError(ERRORS.TOO_LARGE, 'This file is too large to preview. Extract it instead.');
      }
      const blob = await readEntry(entry, { type: 'text/plain' });
      return blob.text();
    },
    /**
     * Extract files one at a time and hand each to `write(entry, blob)`.
     * Stops on the first error unless `continueOnError` is set, in which
     * case failures are collected and returned.
     */
    async extract(selection, write, { signal, onProgress, continueOnError = false } = {}) {
      const list = (selection || files).filter((e) => !e.directory);
      const totalBytes = list.reduce((sum, e) => sum + (e.size || 0), 0);
      if (totalBytes > limits.maxTotalBytes) {
        throw new ArchiveError(
          ERRORS.TOO_LARGE,
          `These files add up to ${formatBytes(totalBytes)}, more than the ${formatBytes(limits.maxTotalBytes)} the app extracts in one go. Select fewer files.`
        );
      }
      if (list.some((e) => e.encrypted) && !password) {
        throw new ArchiveError(ERRORS.PASSWORD_REQUIRED, 'This zip is password protected.');
      }
      let doneBytes = 0;
      let doneFiles = 0;
      const failed = [];
      for (const entry of list) {
        if (signal?.aborted) throw new ArchiveError(ERRORS.CANCELLED, 'Extraction was cancelled.');
        try {
          const blob = await readEntry(entry, {
            signal,
            onBytes: (n) => onProgress?.({ phase: 'read', entry, doneFiles, totalFiles: list.length, doneBytes: (doneBytes += n), totalBytes }),
          });
          await write(entry, blob);
          doneFiles += 1;
          onProgress?.({ phase: 'written', entry, doneFiles, totalFiles: list.length, doneBytes, totalBytes });
        } catch (error) {
          const mapped = mapZipError(zip, error);
          if (!continueOnError || mapped.code === ERRORS.CANCELLED || mapped.code === ERRORS.WRONG_PASSWORD) throw mapped;
          failed.push({ entry, error: mapped });
        }
      }
      return { extracted: doneFiles, failed };
    },
    close() {
      return zipReader.close();
    },
  };
}

/** Every parent folder of a path: "a/b/c.txt" gives ["a", "a/b"]. */
export function folderPathsOf(path) {
  const parts = path.split('/').slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
}

/** Build a nested tree for the file list view. */
export function buildTree(entries) {
  const root = { name: '', path: '', folders: new Map(), files: [] };
  const ensure = (path) => {
    let node = root;
    if (!path) return node;
    let acc = '';
    for (const part of path.split('/')) {
      acc = acc ? `${acc}/${part}` : part;
      if (!node.folders.has(part)) node.folders.set(part, { name: part, path: acc, folders: new Map(), files: [] });
      node = node.folders.get(part);
    }
    return node;
  };
  for (const entry of entries) {
    if (entry.directory) ensure(entry.path);
    else ensure(folderPathsOf(entry.path).pop() || '').files.push(entry);
  }
  return root;
}
