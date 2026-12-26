// Open Doors Unzip: Google Drive integration.
//
// Uses the drive.file scope for files: the app can see the zip the user opens
// with it (from Drive's "Open with" menu or the file picker) and the files
// and folders it creates. It cannot browse the rest of the user's Drive.
// Calls go straight from the browser to Google; there is no app server.

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
// Lets Drive list the app under "Open with" for zip files. Gives no file access.
export const INSTALL_SCOPE = 'https://www.googleapis.com/auth/drive.install';
export const FOLDER_MIME = 'application/vnd.google-apps.folder';
export const ZIP_MIME_TYPES = [
  'application/zip',
  'application/x-zip-compressed',
  'application/x-zip',
  'multipart/x-zip',
];
const MULTIPART_LIMIT = 5 * 1024 * 1024;

/** Every folder path the extracted files need, parents before children. */
export function planDriveFolders(filePaths) {
  const folders = new Set();
  for (const path of filePaths) {
    const parts = path.split('/').slice(0, -1);
    for (let i = 1; i <= parts.length; i += 1) folders.add(parts.slice(0, i).join('/'));
  }
  return [...folders].sort((a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b));
}

/** Read Drive's "Open with" launch parameters from the page address. */
export function readDriveState(search = globalThis.location?.search || '') {
  const raw = new URLSearchParams(search).get('state');
  if (!raw) return null;
  try {
    const state = JSON.parse(raw);
    return {
      action: state.action || 'open',
      ids: Array.isArray(state.ids) ? state.ids.filter((id) => /^[\w-]{10,}$/.test(id)) : [],
      folderId: typeof state.folderId === 'string' ? state.folderId : null,
      userId: typeof state.userId === 'string' ? state.userId : null,
      resourceKeys: state.resourceKeys && typeof state.resourceKeys === 'object' ? state.resourceKeys : {},
    };
  } catch {
    return null;
  }
}

export function driveFolderUrl(id) {
  return `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}

export class DriveError extends Error {
  constructor(status, message, reason) {
    super(message);
    this.name = 'DriveError';
    this.status = status;
    this.reason = reason;
  }
}

// An interrupted write can have succeeded in Drive even when the response
// never reached this browser. Never blindly replay a create or upload.
export const WRITE_OUTCOME_UNKNOWN = 'writeOutcomeUnknown';
function unconfirmedWrite(status = 0) {
  return new DriveError(status,
    'Google Drive did not confirm this write. It may already exist. Check the destination in Drive before trying again.',
    WRITE_OUTCOME_UNKNOWN);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createDriveClient(config) {
  let token = null;
  let tokenExpires = 0;
  let tokenClient = null;
  let pickerReady = null;

  function configured() {
    return Boolean(config?.clientId);
  }

  async function ensureTokenClient(hint) {
    if (tokenClient) return tokenClient;
    await loadScript('https://accounts.google.com/gsi/client');
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: config.clientId,
      scope: `${DRIVE_SCOPE} ${INSTALL_SCOPE}`,
      hint: hint || undefined,
      callback: () => {},
    });
    return tokenClient;
  }

  /** Ask Google for an access token. Must run from a click on first use. */
  async function signIn({ hint, prompt = '' } = {}) {
    if (!configured()) throw new DriveError(0, 'Google Drive is not set up for this copy of the app yet.');
    if (token && Date.now() < tokenExpires - 60_000) return token;
    const client = await ensureTokenClient(hint);
    return new Promise((resolve, reject) => {
      client.callback = (response) => {
        if (response.error) return reject(new DriveError(401, response.error_description || response.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(response, DRIVE_SCOPE)) {
          return reject(new DriveError(403, 'Drive access was not granted, so the app cannot open or save files there.'));
        }
        token = response.access_token;
        tokenExpires = Date.now() + Number(response.expires_in || 3600) * 1000;
        resolve(token);
      };
      client.error_callback = (err) => reject(new DriveError(401, err?.message || 'Sign-in was closed.'));
      client.requestAccessToken({ prompt });
    });
  }

  function signOut() {
    if (token && globalThis.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
    token = null;
    tokenExpires = 0;
  }

  async function request(url, init = {}, { retries = 4, raw = false } = {}) {
    const method = (init.method || 'GET').toUpperCase();
    const readOnly = method === 'GET' || method === 'HEAD';
    for (let attempt = 0; ; attempt += 1) {
      let response;
      try {
        response = await fetch(url, {
          ...init,
          headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        if (!readOnly) throw unconfirmedWrite();
        throw error;
      }
      if (response.ok) {
        if (raw) return response;
        if (readOnly) return response.status === 204 ? null : response.json();
        // The file/folder creation and upload completion endpoints all request
        // the new file ID. A malformed or empty response is not confirmation.
        let result;
        try {
          result = await response.json();
        } catch {
          throw unconfirmedWrite(response.status);
        }
        if (typeof result?.id !== 'string' || !result.id.trim()) {
          throw unconfirmedWrite(response.status);
        }
        return result;
      }
      if (!readOnly && (response.status >= 500 || response.status === 408 || response.status === 308)) {
        throw unconfirmedWrite(response.status);
      }
      let reason = '';
      let message = `Google Drive answered ${response.status}.`;
      try {
        const body = await response.json();
        reason = body?.error?.errors?.[0]?.reason || body?.error?.status || '';
        message = body?.error?.message || message;
      } catch {
        /* not JSON */
      }
      const retryable =
        response.status === 429 || response.status >= 500 ||
        (response.status === 403 && /rateLimitExceeded|userRateLimitExceeded/.test(reason));
      if (readOnly && retryable && attempt < retries) {
        await sleep(Math.min(16_000, 500 * 2 ** attempt + Math.random() * 400));
        continue;
      }
      if (response.status === 401) {
        token = null;
        tokenExpires = 0;
      }
      throw new DriveError(response.status, message, reason);
    }
  }

  function withKey(id, resourceKeys) {
    const key = resourceKeys?.[id];
    return key ? { 'X-Goog-Drive-Resource-Keys': `${id}/${key}` } : {};
  }

  async function getMetadata(id, resourceKeys) {
    const fields = 'id,name,size,mimeType,parents,capabilities(canAddChildren,canDownload),webViewLink';
    return request(`${DRIVE_API}/files/${encodeURIComponent(id)}?fields=${fields}&supportsAllDrives=true`, {
      headers: withKey(id, resourceKeys),
    });
  }

  async function download(id, resourceKeys) {
    const response = await request(
      `${DRIVE_API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true&acknowledgeAbuse=false`,
      { headers: withKey(id, resourceKeys) },
      { raw: true }
    );
    return response.blob();
  }

  async function canWriteTo(folderId) {
    if (!folderId || folderId === 'root') return true;
    try {
      const meta = await request(
        `${DRIVE_API}/files/${encodeURIComponent(folderId)}?fields=capabilities(canAddChildren)&supportsAllDrives=true`
      );
      return Boolean(meta?.capabilities?.canAddChildren);
    } catch {
      return false;
    }
  }

  async function createFolder(name, parentId) {
    return request(`${DRIVE_API}/files?supportsAllDrives=true&fields=id,name,webViewLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mimeType: FOLDER_MIME, parents: [parentId || 'root'] }),
    });
  }

  async function uploadFile(name, blob, parentId, mimeType) {
    const metadata = {
      name,
      parents: [parentId || 'root'],
      mimeType: mimeType || blob.type || 'application/octet-stream',
    };
    if (blob.size <= MULTIPART_LIMIT) {
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', blob);
      return request(`${UPLOAD_API}/files?uploadType=multipart&supportsAllDrives=true&fields=id,name`, {
        method: 'POST',
        body: form,
      });
    }
    // Resumable upload for large files.
    const start = await request(
      `${UPLOAD_API}/files?uploadType=resumable&supportsAllDrives=true&fields=id,name`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': metadata.mimeType,
          'X-Upload-Content-Length': String(blob.size),
        },
        body: JSON.stringify(metadata),
      },
      { raw: true }
    );
    const session = start.headers.get('Location');
    if (!session) throw unconfirmedWrite(start.status);
    return request(session, { method: 'PUT', body: blob });
  }

  /**
   * Returns a writer for archive.extract(): it builds the zip's folder
   * structure under `rootFolderId` and uploads each file into place.
   */
  function folderWriter(rootFolderId) {
    const folderIds = new Map([['', rootFolderId]]);
    const pending = new Map();
    async function folderFor(path) {
      if (folderIds.has(path)) return folderIds.get(path);
      if (pending.has(path)) return pending.get(path);
      const parts = path.split('/');
      const promise = (async () => {
        const parentId = await folderFor(parts.slice(0, -1).join('/'));
        const folder = await createFolder(parts[parts.length - 1], parentId);
        folderIds.set(path, folder.id);
        return folder.id;
      })();
      pending.set(path, promise);
      return promise;
    }
    return async (entry, blob) => {
      const parentPath = entry.path.split('/').slice(0, -1).join('/');
      const parentId = await folderFor(parentPath);
      await uploadFile(entry.name, blob, parentId, entry.mimeType);
    };
  }

  async function loadPicker() {
    if (!pickerReady) {
      pickerReady = (async () => {
        await loadScript('https://apis.google.com/js/api.js');
        await new Promise((resolve, reject) =>
          gapi.load('picker', { callback: resolve, onerror: () => reject(new Error('Picker did not load.')) })
        );
      })();
    }
    return pickerReady;
  }

  /** Let the user choose a zip (kind "zip") or a destination folder (kind "folder"). */
  async function pick(kind = 'zip') {
    if (!config.apiKey || !config.appId) {
      throw new DriveError(0, 'The Google file picker is not set up for this copy of the app yet.');
    }
    await signIn();
    await loadPicker();
    return new Promise((resolve) => {
      const P = google.picker;
      let view;
      if (kind === 'folder') {
        view = new P.DocsView(P.ViewId.FOLDERS)
          .setIncludeFolders(true)
          .setSelectFolderEnabled(true)
          .setMimeTypes(FOLDER_MIME);
      } else {
        view = new P.DocsView(P.ViewId.DOCS).setIncludeFolders(true).setMimeTypes(ZIP_MIME_TYPES.join(','));
      }
      const picker = new P.PickerBuilder()
        .addView(view)
        .enableFeature(P.Feature.SUPPORT_DRIVES)
        .setOAuthToken(token)
        .setDeveloperKey(config.apiKey)
        .setAppId(config.appId)
        .setTitle(kind === 'folder' ? 'Choose where to put the files' : 'Choose a zip file')
        .setCallback((data) => {
          if (data.action === P.Action.PICKED) {
            const doc = data.docs[0];
            resolve({ id: doc.id, name: doc.name, resourceKey: doc.resourceKey || null });
          } else if (data.action === P.Action.CANCEL) {
            resolve(null);
          }
        })
        .build();
      picker.setVisible(true);
    });
  }

  return {
    configured,
    signIn,
    signOut,
    get signedIn() {
      return Boolean(token) && Date.now() < tokenExpires;
    },
    getMetadata,
    download,
    canWriteTo,
    createFolder,
    uploadFile,
    folderWriter,
    pick,
  };
}
