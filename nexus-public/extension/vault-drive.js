// Google Drive appDataFolder storage for the encrypted vault file.
// Only ciphertext is uploaded. The drive.appdata scope lets the extension see
// its own hidden folder and nothing else in the user's Drive.

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
export const VAULT_FILE_NAME = 'nexus-vault.enc.json';
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';

async function request(fetchImpl, token, url, options = {}) {
  const response = await fetchImpl(url, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  if (response.status === 401) throw Object.assign(new Error('Google sign-in expired. Sync again to sign in.'), { code: 'auth' });
  if (response.status === 403 || response.status === 429) throw Object.assign(new Error('Google Drive is busy or refused the request. Try again shortly.'), { code: 'rate' });
  if (!response.ok) throw new Error(`Google Drive returned an error (${response.status}).`);
  return response;
}

export async function findVaultFile(token, fetchImpl = fetch) {
  const query = new URLSearchParams({
    spaces: 'appDataFolder', fields: 'files(id,modifiedTime)', pageSize: '10',
    q: `name = '${VAULT_FILE_NAME}' and trashed = false`,
  });
  const body = await (await request(fetchImpl, token, `${API}?${query}`)).json();
  const files = Array.isArray(body.files) ? body.files : [];
  files.sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
  return files[0] || null;
}

export async function downloadVault(token, fetchImpl = fetch) {
  const file = await findVaultFile(token, fetchImpl);
  if (!file) return { fileId: null, envelope: null };
  const response = await request(fetchImpl, token, `${API}/${encodeURIComponent(file.id)}?alt=media`);
  return { fileId: file.id, envelope: await response.json() };
}

export async function uploadVault(token, envelope, fileId = null, fetchImpl = fetch) {
  const boundary = `nexus-${globalThis.crypto.randomUUID()}`;
  const metadata = fileId ? {} : { name: VAULT_FILE_NAME, parents: ['appDataFolder'], mimeType: 'application/json' };
  const body = [
    `--${boundary}`, 'Content-Type: application/json; charset=UTF-8', '', JSON.stringify(metadata),
    `--${boundary}`, 'Content-Type: application/json', '', JSON.stringify(envelope), `--${boundary}--`, '',
  ].join('\r\n');
  const url = fileId
    ? `${UPLOAD}/${encodeURIComponent(fileId)}?uploadType=multipart&fields=id`
    : `${UPLOAD}?uploadType=multipart&fields=id`;
  const response = await request(fetchImpl, token, url, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  return (await response.json()).id;
}

/** Retry a Drive call with exponential backoff on rate limits and network errors. */
export async function withBackoff(task, { attempts = 4, baseDelay = 800, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try { return await task(); } catch (error) {
      lastError = error;
      if (error.code === 'auth' || attempt === attempts - 1) break;
      await sleep(baseDelay * 2 ** attempt);
    }
  }
  throw lastError;
}

/** Get a Drive token through Chrome's identity API. Needs the oauth2 block in manifest.json. */
export async function getDriveToken(chromeApi, { interactive = true } = {}) {
  const manifest = chromeApi.runtime.getManifest();
  if (!chromeApi.identity?.getAuthToken || !manifest.oauth2?.client_id || /YOUR_|example/i.test(manifest.oauth2.client_id)) {
    throw Object.assign(new Error('Drive sync is not set up yet. Add your Google OAuth client ID to manifest.json (see the README).'), { code: 'setup' });
  }
  const result = await chromeApi.identity.getAuthToken({ interactive, scopes: [DRIVE_SCOPE] });
  const token = typeof result === 'string' ? result : result?.token;
  if (!token) throw Object.assign(new Error('Google sign-in was cancelled.'), { code: 'auth' });
  return token;
}

export async function dropDriveToken(chromeApi, token) {
  if (token && chromeApi.identity?.removeCachedAuthToken) await chromeApi.identity.removeCachedAuthToken({ token });
}
