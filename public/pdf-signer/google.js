import { SIGNER_CONFIG } from './config.js';

const GIS = 'https://accounts.google.com/gsi/client';
export const SCOPE_EMAIL = 'openid email profile';
export const SCOPE_GMAIL = 'https://www.googleapis.com/auth/gmail.send';
export const SCOPE_DRIVE = 'https://www.googleapis.com/auth/drive.file';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Google sign-in did not load.'));
    document.head.appendChild(script);
  });
}

export function googleConfigured() {
  return Boolean(SIGNER_CONFIG.googleClientId);
}

export function drivePickerConfigured() {
  return Boolean(SIGNER_CONFIG.googleClientId && SIGNER_CONFIG.googleApiKey && SIGNER_CONFIG.googleAppId);
}

export function createGoogleClient() {
  let token = null;
  let expires = 0;
  let granted = new Set();
  let email = '';

  async function request(scopes, prompt = '') {
    if (!googleConfigured()) throw new Error('Google sign-in is not set up for this copy of the app yet.');
    await loadScript(GIS);
    const needed = scopes.filter((scope) => !granted.has(scope));
    if (token && Date.now() < expires - 60_000 && needed.length === 0) return token;
    const client = google.accounts.oauth2.initTokenClient({
      client_id: SIGNER_CONFIG.googleClientId,
      scope: [...new Set([...granted, ...scopes])].join(' '),
      callback: () => {},
    });
    token = await new Promise((resolve, reject) => {
      client.callback = (response) => {
        if (response.error) return reject(new Error(response.error_description || response.error));
        resolve(response);
      };
      client.error_callback = (err) => reject(new Error(err?.message || 'Sign-in was closed.'));
      client.requestAccessToken({ prompt: needed.length ? prompt : '' });
    }).then((response) => {
      granted = new Set(String(response.scope || '').split(/\s+/).filter(Boolean));
      expires = Date.now() + Number(response.expires_in || 3600) * 1000;
      return response.access_token;
    });
    return token;
  }

  return {
    get email() { return email; },
    get signedIn() { return Boolean(token) && Date.now() < expires; },
    async signIn() {
      const access = await request([SCOPE_EMAIL], 'select_account');
      const profile = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${access}` },
      }).then((res) => res.json());
      email = profile.email || '';
      return { email, access };
    },
    async gmailToken() {
      if (!this.signedIn) await this.signIn();
      return request([SCOPE_EMAIL, SCOPE_GMAIL]);
    },
    async driveToken() {
      if (!this.signedIn) await this.signIn();
      return request([SCOPE_EMAIL, SCOPE_DRIVE]);
    },
    signOut() {
      if (token && globalThis.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token, () => {});
      token = null;
      expires = 0;
      granted = new Set();
      email = '';
    },
    async pickPdf() {
      if (!drivePickerConfigured()) throw new Error('The Google Drive picker is not set up yet.');
      const access = await this.driveToken();
      await loadScript('https://apis.google.com/js/api.js');
      await new Promise((resolve, reject) => gapi.load('picker', { callback: resolve, onerror: reject }));
      return new Promise((resolve) => {
        const view = new google.picker.DocsView(google.picker.ViewId.DOCS)
          .setIncludeFolders(true)
          .setMimeTypes('application/pdf');
        const picker = new google.picker.PickerBuilder()
          .addView(view)
          .enableFeature(google.picker.Feature.SUPPORT_DRIVES)
          .setOAuthToken(access)
          .setDeveloperKey(SIGNER_CONFIG.googleApiKey)
          .setAppId(SIGNER_CONFIG.googleAppId)
          .setTitle('Choose a PDF')
          .setCallback((data) => {
            if (data.action === google.picker.Action.PICKED) resolve(data.docs[0]);
            else if (data.action === google.picker.Action.CANCEL) resolve(null);
          })
          .build();
        picker.setVisible(true);
      });
    },
    async downloadDriveFile(id) {
      const access = await this.driveToken();
      const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {
        headers: { Authorization: `Bearer ${access}` },
      });
      if (!response.ok) throw new Error('Google Drive could not download that PDF.');
      return response.blob();
    },
    async savePdfToDrive(name, blob) {
      const access = await this.driveToken();
      const metadata = { name, mimeType: 'application/pdf' };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', blob);
      const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink', {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}` },
        body: form,
      });
      if (!response.ok) throw new Error('Google Drive did not save the signed copy.');
      return response.json();
    },
    async sendGmail({ to, subject, body }) {
      const access = await this.gmailToken();
      const raw = [
        `To: ${to}`,
        `Subject: ${subject}`,
        'Content-Type: text/plain; charset=utf-8',
        '',
        body,
      ].join('\r\n');
      const encoded = btoa(unescape(encodeURIComponent(raw))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ raw: encoded }),
      });
      if (!response.ok) throw new Error('Gmail did not send the message.');
      return response.json();
    },
  };
}
