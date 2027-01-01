# Open Doors PDF Signer for Google Drive

A free Google Workspace add-on. Select a PDF in Google Drive, open the signer,
draw or type a signature (with optional printed name and date), choose the
pages and position, and a signed copy is saved next to the original. The
original file is never changed.

- The PDF is signed in the user's browser with pdf-lib 1.17.1 (MIT), loaded from
  jsDelivr with a pinned integrity hash.
- Scopes: `drive.file` (only files the user selects and the copies it creates),
  `drive.addons.metadata.readonly` (to know which file is selected) and
  `script.external_request` (to call the Drive API for that file).
- No account, analytics, or server storage. Apps Script runs as the user.
- It adds a visible mark. It is not a certificate-based digital signature and
  does not verify identity.

Files: `appsscript.json` (manifest), `Code.gs` (Drive cards, Drive read and
save), `Sign.html` (signer page), `Layout.html` (generated from
`nexus-public/extension/signature-layout.js`; run
`node scripts/build-signer-addon.mjs` after changing that file).

## Test it yourself (no Marketplace needed)

1. Install clasp once: `npm install -g @google/clasp`, then `clasp login`.
2. In this folder: `clasp create --type standalone --title "Open Doors PDF Signer"`,
   then `clasp push`.
3. In the Apps Script editor: **Deploy > New deployment > Web app** (execute as
   *User accessing the web app*, access *Anyone with Google account*). Then
   **Deploy > Test deployments > Google Workspace add-on > Install**.
4. Open Google Drive, select a PDF, and open the signer from the right-hand
   add-on panel. The first time, choose **Allow access to this PDF**.

Check: a multi-page PDF, a rotated page, a PDF in a shared drive, and a PDF
in a folder you don't own (the copy then goes to My Drive, and the page says so).

## Publish on the Google Workspace Marketplace (owner steps)

1. Create a Google Cloud project, link it to the Apps Script project
   (Project Settings > Google Cloud Platform project), and enable the
   Google Workspace Marketplace SDK and Google Drive API.
2. Configure the OAuth consent screen (External), with the app name
   **Open Doors PDF Signer**, support email, logo, home page
   `https://nicholai.online/pdf-signer`, the
   [Drive add-on privacy policy](https://nicholai.online/pdf-signer/privacy),
   [terms](https://nicholai.online/pdf-signer/terms), and the three scopes
   above. `drive.file` is a non-sensitive scope, so a full security assessment
   should not be needed; Google still verifies the brand and domain.
3. Create a versioned deployment of the script and enter its deployment ID in
   the Marketplace SDK **App configuration** (Google Workspace add-on, Drive).
4. Fill in the **Store listing**: name, short and full description,
   screenshots (1280x800), 128 px and 32 px icons, category (Productivity),
   pricing Free, and the privacy, terms and
   [support](https://nicholai.online/pdf-signer/support) links. Set visibility
   to Public.
5. Submit for review. Google reviews public apps before they appear.

The owner checklist is in
[docs/store-listings/pdf-signer-submit-checklist.md](../../docs/store-listings/pdf-signer-submit-checklist.md).

The Marketplace itself charges no listing fee. Publishing stays a manual step
for the owner.

## Privacy text for the website

Suggested wording for the privacy page, below the extension's section:

> **Google Drive add-on.** When you select a PDF in Google Drive and open the
> signer, the add-on reads that one file through the Google Drive API and your
> browser adds the signature. The signed copy is saved to your Google Drive.
> The add-on uses the `drive.file` permission, so it can open only files you
> choose and files it creates. Open Doors Digital does not receive, store or
> share your documents or signatures, and the add-on has no analytics or
> advertising. You can remove its access at any time in your Google Account
> under Security > Third-party apps.

## License

GPL-3.0, like the rest of this repository. pdf-lib is MIT licensed.
