// Open Doors PDF Signer: public OAuth settings.
//
// These values come from the Google Cloud project and the Microsoft Entra app
// (see docs/pdf-signer/SETUP.md). They are public identifiers, not secrets.
// While a value is empty, the matching sign-in button stays hidden and local
// upload, download, and copied signing links still work.

export const SIGNER_CONFIG = Object.freeze({
  googleClientId: '',
  googleApiKey: '',
  googleAppId: '',
  microsoftClientId: '',
  apiBase: '',
});

export const APP_INFO = Object.freeze({
  name: 'Open Doors PDF Signer',
  version: '0.2.0',
  supportEmail: 'Nicholai@opendoorsdigital.org',
});
