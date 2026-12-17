// Open Doors Unzip: Google settings.
//
// These three values come from the Google Cloud project that owns the app
// (see docs/open-doors-unzip/README.md). They are public identifiers that
// every visitor's browser receives, not secrets. Restrict the API key to
// this site's address and to the Google Picker API in the Cloud console.
//
// While they are empty, the app still works for zip files on the user's
// own computer, and the Google Drive buttons stay hidden.
export const GOOGLE_CONFIG = Object.freeze({
  // OAuth 2.0 Client ID of type "Web application".
  clientId: '',
  // Browser API key, used only by the Google Picker.
  apiKey: '',
  // Cloud project number (the "App ID" in the Drive UI integration).
  appId: '',
});

export const APP_INFO = Object.freeze({
  name: 'Open Doors Unzip',
  version: '0.1.0',
  supportEmail: '',
});
