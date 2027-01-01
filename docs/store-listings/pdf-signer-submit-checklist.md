# Open Doors PDF Signer: submit checklist

These steps need Nicholai signed in with his own Google account. Everything
that can be prepared without signing in is already in this repository.

Use the listing draft in
[pdf-signer-workspace-marketplace.md](pdf-signer-workspace-marketplace.md).
Do not paste secrets, client IDs, or API keys into the repo. This add-on does
not need them.

The listing domain is **nicholai.online**. The app name on the consent screen
and the Marketplace listing must both be **Open Doors PDF Signer**.

## Before you start

- [ ] Confirm https://nicholai.online/pdf-signer, `/pdf-signer/privacy`,
      `/pdf-signer/terms` and `/pdf-signer/support` load after this change is
      deployed.
- [ ] In Google Search Console, make your own account an **owner** of
      `nicholai.online` if it is not already. The property was verified under
      another account; Google checks that a Cloud project owner verified the
      authorized domain.

## Cloud project and APIs

- [ ] Create a Google Cloud project for Open Doors PDF Signer, or open the
      owner-designated Signer project. Do not reuse the Open Doors Unzip
      project, and do not change the Amazing Grace Firebase project.
- [ ] Enable the **Google Workspace Marketplace SDK**.
- [ ] Enable the **Google Drive API**.

## OAuth consent screen

- [ ] Open Google Auth Platform / OAuth consent screen.
- [ ] Set user type to **External**.
- [ ] Set the app name to **Open Doors PDF Signer** (same as the listing).
- [ ] Add your support email and developer contact email.
- [ ] Upload `workspace-addons/pdf-signer/listing/icon-128.png` as the logo.
- [ ] Home page: `https://nicholai.online/pdf-signer`
- [ ] Pricing page, if mentioned: `https://nicholai.online/pdf-signer/pricing`
- [ ] Privacy policy: `https://nicholai.online/pdf-signer/privacy`
- [ ] Terms of service: `https://nicholai.online/pdf-signer/terms`
- [ ] Authorized domain: `nicholai.online`
- [ ] Add the three non-sensitive scopes from `appsscript.json`:
      `drive.file`, `drive.addons.metadata.readonly`,
      `script.external_request`.
- [ ] Add your own Google account as a test user while the app is in Testing.

## Website OAuth (separate from the Drive add-on)

The website at `/pdf-signer` can collect signatures with a copied link and
no Google setup. Turn on account features only after the envelope service
is configured (`docs/pdf-signer/SETUP.md`).

- [ ] Create a **Web** OAuth client for the website. Authorized JavaScript
      origin: `https://nicholai.online`.
- [ ] Enable the Gmail API, Google Drive API and Google Picker API.
- [ ] Add website scopes: `openid email profile`, `drive.file`, and
      `gmail.send`. **`gmail.send` is a sensitive scope** and requires
      Google OAuth verification before public use.
- [ ] Put the public client ID, Picker API key and project number in
      `public/pdf-signer/config.js`. These are not secrets.
- [ ] If Outlook send should appear, create a Microsoft **Entra app
      registration** (SPA), redirect URI
      `https://nicholai.online/pdf-signer`, delegated `User.Read` and
      `Mail.Send`, and put the public client ID in
      `public/pdf-signer/config.js`.

## Apps Script project

- [ ] Install clasp if needed: `npm install -g @google/clasp`, then
      `clasp login`.
- [ ] In `workspace-addons/pdf-signer/`:
      `clasp create --type standalone --title "Open Doors PDF Signer"`
      (skip create if the project already exists), then `clasp push`.
- [ ] In Apps Script: Project Settings, paste the Cloud **project number**
      to link this script to the Cloud project above.
- [ ] Deploy > New deployment > **Web app**: execute as *User accessing the
      web app*, access *Anyone with Google account*. Copy the `/exec` URL
      only for your own testing.
- [ ] Deploy > Test deployments > Google Workspace add-on > Install. In
      Drive, select a PDF and confirm the signer opens.

## Versioned deployment

- [ ] Deploy > New deployment > type **Add-on** (or Editor add-on /
      Google Workspace add-on, as the dialog labels it). Create a numbered
      version. Copy the **deployment ID**. This is not the web app `/exec`
      URL.

## Marketplace SDK configuration

- [ ] Google Cloud console > Google Workspace Marketplace SDK > App
      Configuration.
- [ ] App visibility: Public. Installation: Individual and admin install.
- [ ] App integration: Google Workspace add-on. Paste the versioned
      deployment ID. Enable Drive.
- [ ] OAuth scopes: the same three scopes as `appsscript.json`.
- [ ] Developer name: Open Doors Digital. Developer website:
      `https://nicholai.online/pdf-signer`.

## Store listing, screenshots, submit

- [ ] Store listing app name: **Open Doors PDF Signer**.
- [ ] Paste the short and detailed descriptions from the listing draft.
- [ ] Upload icons `icon-32.png`, `icon-48.png`, `icon-96.png`,
      `icon-128.png` and banner `card-banner-220x140.png` from
      `workspace-addons/pdf-signer/listing/`.
- [ ] Take 1280x800 screenshots that show the Google Drive integration:
      1. Drive with a PDF selected and the add-on card in the side panel.
      2. The signer page with a signature drawn and placed.
      3. Drive showing the signed copy next to the original.
- [ ] Support links:
      - Terms: `https://nicholai.online/pdf-signer/terms`
      - Privacy: `https://nicholai.online/pdf-signer/privacy`
      - Support: `https://nicholai.online/pdf-signer/support`
- [ ] Category: Productivity. Pricing: Free. Language: English.
- [ ] Accept the Marketplace terms and submit for review.

Google reviews public listings before they appear. Watch the developer email
for review questions.
