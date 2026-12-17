# Open Doors Unzip: Google Workspace Marketplace draft

Draft text and notes for the Marketplace listing and Google's review. Review
everything here before you paste it into the Google Cloud console.

## Store listing

**App name:** Open Doors Unzip

**Short description (up to 200 characters):**
Open, preview and extract zip files in Google Drive, including password-protected zips. Free, with no ads, and your files never pass through our servers.

**Detailed description:**

Open Doors Unzip lets you look inside a zip file in Google Drive and take out
just what you need.

- Open any zip from Drive's "Open with" menu or from the Google file picker.
- See every file and folder, with sizes and dates, before you extract anything.
- Preview text, code, images, PDFs, audio and video right in the browser.
- Extract everything or only the files you select into a new Drive folder,
  with the zip's folder layout kept.
- Open password-protected zips (ZipCrypto and AES-256).
- Save files to your computer instead, if you prefer.

Private by design: zips are opened in your own browser. The app has no server,
keeps no copy of your files and never sees your passwords. It asks only for
access to the files you open with it and the files it creates, not your whole
Drive.

Free and ad-free, with no account to create.

**Category:** Productivity (or Utilities, if offered)

**Pricing:** Free

**Graphics needed (owner to prepare):**
- App icons 32x32, 48x48, 96x96 and 128x128: `public/unzip/icons/`
- Card banner 220x140
- At least one screenshot (1280x800 recommended): the file list of an opened
  zip, the password prompt, and the "Saved to Drive" result.

**Links (on your verified domain):**
- Terms of service: `https://YOUR-DOMAIN/unzip/terms.html`
- Privacy policy: `https://YOUR-DOMAIN/unzip/privacy.html`
- Support: an address or page you monitor (not filled in yet)

## OAuth scopes and justification

| Scope | Sensitivity | Why the app needs it |
| --- | --- | --- |
| `https://www.googleapis.com/auth/drive.file` | Non-sensitive | Download the zip the user opens with the app, and create the folder and files the user chooses to extract. The app can't see other files. |
| `https://www.googleapis.com/auth/drive.install` | Non-sensitive | Lets the app appear in Drive's "Open with" menu for zip files after the user installs it. |

Because both scopes are non-sensitive, Google's documentation says the app
does not need the sensitive or restricted scope verification or a third-party
security assessment. Brand verification of the consent screen (name, logo,
domain) still applies to public apps.

**Justification text for the consent screen:**
Open Doors Unzip opens zip files that the user selects in Google Drive and saves
the files the user chooses to extract into a new Drive folder. It uses the
drive.file scope so it can only access those files, and drive.install so it can
appear in Drive's Open with menu. All processing happens in the user's browser;
no file data is sent to or stored on our servers.

**Demo video outline (if Google asks for one):**
1. In Drive, right-click a zip > Open with > Open Doors Unzip.
2. Show the Google consent screen naming the drive.file permission.
3. Browse the file list, preview a file, unlock a password-protected zip.
4. Extract to Drive and open the new folder.

## Privacy notes for the reviewer

- No server: the app is static files. Drive calls go from the browser to Google.
- No storage of Google data: the access token lives in page memory only; no
  cookies, localStorage or IndexedDB hold user data. The service worker caches
  only the app's own files.
- No analytics or advertising SDKs on the app's pages.
- The privacy policy includes the Google API Services User Data Policy
  "Limited Use" statement.

## Pre-submission checks

- [ ] Domain verified in Search Console and listed as an authorized domain.
- [ ] `config.js` filled in; API key restricted to the domain and Picker API.
- [ ] Privacy and terms pages reviewed, support email added, published.
- [ ] Open with from Drive works for: a normal zip, a ZipCrypto zip, an AES zip,
      a zip in a shared drive, a zip shared with you by someone else.
- [ ] Extract lands next to the zip when you own that folder, and in My Drive or
      a picked folder otherwise.
- [ ] A wrong password shows the "didn't work" message and nothing is created.
- [ ] Cancel during a long extraction stops it and links to the partial folder.
- [ ] Works in Chrome, Edge, Firefox and Safari, and on a phone-sized screen.
- [ ] Screenshots and banner uploaded; listing reviewed in preview.

## Things only the owner can do

- Create the Cloud project and accept Google Cloud's terms.
- Verify the domain in Search Console.
- Fill in and publish the consent screen, including brand verification.
- Decide trader status and developer details for the listing.
- Submit the listing for Google's review.
