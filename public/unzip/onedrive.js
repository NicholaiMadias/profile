// Experimental destination adapter. OAuth/UI integration is intentionally separate.
// The caller supplies a short-lived delegated Graph token (never persisted here).
const GRAPH = 'https://graph.microsoft.com/v1.0';
export const ONEDRIVE_MAX_SIMPLE_UPLOAD = 250_000_000;
export const ONEDRIVE_WRITE_UNKNOWN = 'writeOutcomeUnknown';

export class OneDriveError extends Error {
  constructor(message, status = 0, reason = '') {
    super(message);
    this.name = 'OneDriveError';
    this.status = status;
    this.reason = reason;
  }
}

export function validateOneDriveName(name) {
  if (typeof name !== 'string' || !name || name === '.' || name === '..' ||
      /[\\/:*?"<>|\x00-\x1f\x7f]/.test(name) || /[ .]$/.test(name) || /^ /.test(name) ||
      /^(?:CON|PRN|AUX|NUL|COM[0-9]|LPT[0-9])(?:\.|$)/i.test(name)) {
    throw new OneDriveError('A file or folder name is not supported by OneDrive. Rename it before extraction.');
  }
  return name;
}

const unknown = status => new OneDriveError(
  'OneDrive did not confirm a write. Check the destination before retrying.',
  status, ONEDRIVE_WRITE_UNKNOWN
);
const itemPath = id => '/me/drive/items/' + encodeURIComponent(id);

export function createOneDriveClient({ getAccessToken, fetchImpl = globalThis.fetch } = {}) {
  async function request(route, { method = 'GET', body, contentType, signal } = {}) {
    if (signal?.aborted) throw new OneDriveError('Extraction cancelled.');
    const token = await getAccessToken?.();
    if (!token) throw new OneDriveError('Connect OneDrive before extracting.', 401);
    const write = method !== 'GET';
    const headers = { Authorization: 'Bearer ' + token };
    if (contentType) headers['Content-Type'] = contentType;
    let response;
    try {
      response = await fetchImpl(GRAPH + route, { method, body, headers, redirect: 'error', signal });
    } catch {
      // The server may have committed a write before the connection was lost.
      throw write ? unknown(0) : new OneDriveError('Could not connect to OneDrive.');
    }
    if (!response.ok) {
      if (write && (response.status >= 500 || response.status === 408)) throw unknown(response.status);
      throw new OneDriveError('OneDrive refused the request (HTTP ' + response.status + ').', response.status);
    }
    try { return await response.json(); }
    catch { throw write ? unknown(response.status) : new OneDriveError('Unexpected OneDrive response.', response.status); }
  }

  async function createFolder(parentId, name, conflict, signal) {
    validateOneDriveName(name);
    const folder = await request(itemPath(parentId) + '/children', {
      method: 'POST', contentType: 'application/json', signal,
      body: JSON.stringify({ name, folder: {}, '@microsoft.graph.conflictBehavior': conflict }),
    });
    if (!folder?.id || !folder.folder) throw unknown(201);
    return folder;
  }

  // App-folder scope: the caller does not supply a destination outside this
  // dedicated folder. The first request may provision the app folder.
  async function beginExtraction(name, signal) {
    validateOneDriveName(name);
    const root = await request('/me/drive/special/approot', { signal });
    if (!root?.id || !root.folder) throw new OneDriveError('OneDrive app folder is unavailable.');
    const destination = await createFolder(root.id, name, 'rename', signal);
    const folders = new Map([['', Promise.resolve(destination.id)]]);
    function folderFor(parts) {
      const key = parts.join('/');
      if (folders.has(key)) return folders.get(key);
      const promise = (async () => {
        const parentId = await folderFor(parts.slice(0, -1));
        const folder = await createFolder(parentId, parts.at(-1), 'fail', signal);
        return folder.id;
      })();
      folders.set(key, promise);
      return promise;
    }
    async function write(entry, blob) {
      const parts = String(entry?.path || '').split('/').map(validateOneDriveName);
      const filename = parts.pop();
      if (filename !== entry.name) throw new OneDriveError('The archive entry name changed unexpectedly.');
      if (!blob || !Number.isInteger(blob.size) || blob.size < 0 || blob.size > ONEDRIVE_MAX_SIMPLE_UPLOAD) {
        throw new OneDriveError('File exceeds the current 250 MB OneDrive upload limit.');
      }
      const parentId = await folderFor(parts);
      const route = itemPath(parentId) + ':/' + encodeURIComponent(filename) +
        ':/content?%40microsoft.graph.conflictBehavior=fail';
      const saved = await request(route, {
        method: 'PUT', body: blob, contentType: 'application/octet-stream', signal,
      });
      if (!saved?.id || saved.name !== filename || saved.size !== blob.size) throw unknown(200);
    }
    return { destination, write };
  }
  return { beginExtraction };
}
