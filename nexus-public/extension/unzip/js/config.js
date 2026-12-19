// The only file you need to edit. All three values come from your Google Cloud project
// and are public identifiers (they are visible in any web app). Never put a client SECRET here.
export const CONFIG = {
  clientId: '',       // OAuth 2.0 Client ID (Web application), ends in .apps.googleusercontent.com
  apiKey: '',         // API key, restricted to your domain and the Google Picker API
  projectNumber: '',  // Cloud project number (digits only)
  folderName: 'Open Doors Unzip', // used only when we can't save next to the archive
  edition: 'extension',    // 'web', 'desktop' or 'extension'. The last two open local files only.
  preview: false,     // true = demo build: saving and Drive are switched off
};
