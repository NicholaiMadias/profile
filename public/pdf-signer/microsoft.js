import { SIGNER_CONFIG } from './config.js';

const AUTH = 'https://login.microsoftonline.com/common/oauth2/v2.0';
const SCOPES = 'openid profile email offline_access User.Read Mail.Send';

export function microsoftConfigured() {
  return Boolean(SIGNER_CONFIG.microsoftClientId);
}

function randomVerifier() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function challenge(verifier) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function createMicrosoftClient() {
  let token = sessionStorage.getItem('pdfSigner.msToken') || '';
  let email = sessionStorage.getItem('pdfSigner.msEmail') || '';

  return {
    get email() { return email; },
    get signedIn() { return Boolean(token); },
    async startSignIn() {
      if (!microsoftConfigured()) throw new Error('Microsoft sign-in is not set up for this copy of the app yet.');
      const verifier = randomVerifier();
      sessionStorage.setItem('pdfSigner.msVerifier', verifier);
      const params = new URLSearchParams({
        client_id: SIGNER_CONFIG.microsoftClientId,
        response_type: 'code',
        redirect_uri: `${location.origin}/pdf-signer`,
        response_mode: 'query',
        scope: SCOPES,
        code_challenge: await challenge(verifier),
        code_challenge_method: 'S256',
      });
      location.assign(`${AUTH}/authorize?${params}`);
    },
    async finishRedirect() {
      const params = new URLSearchParams(location.search);
      const code = params.get('code');
      if (!code || !microsoftConfigured()) return null;
      const verifier = sessionStorage.getItem('pdfSigner.msVerifier');
      const body = new URLSearchParams({
        client_id: SIGNER_CONFIG.microsoftClientId,
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${location.origin}/pdf-signer`,
        code_verifier: verifier || '',
      });
      const response = await fetch(`${AUTH}/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!response.ok) throw new Error('Microsoft sign-in did not finish.');
      const data = await response.json();
      token = data.access_token;
      sessionStorage.setItem('pdfSigner.msToken', token);
      const me = await fetch('https://graph.microsoft.com/v1.0/me', { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.json());
      email = me.mail || me.userPrincipalName || '';
      sessionStorage.setItem('pdfSigner.msEmail', email);
      history.replaceState({}, '', '/pdf-signer');
      return { email };
    },
    signOut() {
      token = '';
      email = '';
      sessionStorage.removeItem('pdfSigner.msToken');
      sessionStorage.removeItem('pdfSigner.msEmail');
      sessionStorage.removeItem('pdfSigner.msVerifier');
    },
    async sendMail({ to, subject, body }) {
      if (!token) throw new Error('Sign in with Microsoft first.');
      const response = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: 'Text', content: body },
            toRecipients: [{ emailAddress: { address: to } }],
          },
        }),
      });
      if (!response.ok) throw new Error('Outlook did not send the message.');
    },
  };
}
