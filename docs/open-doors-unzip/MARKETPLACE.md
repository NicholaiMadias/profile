# Open Doors Unzip: Google Workspace Marketplace kit

Everything needed to publish Open Doors Unzip, with the values filled in.
The app is live at https://nicholai.online/unzip (Vercel project `profile`,
domain `nicholai.online`). The steps below need Nicholai's Google sign-in,
acceptance of Google's terms, or a submission, so only he can do them.

One limit of sharing a project: the Marketplace SDK holds one app listing per
Cloud project. If the PDF signer add-on later gets its own Marketplace
listing, it needs either its own project or to be listed together with
Open Doors Unzip as one app.

## Values to copy

| Field | Value |
| --- | --- |
| App name | Open Doors Unzip |
| Home page | https://nicholai.online/unzip |
| Privacy policy | https://nicholai.online/unzip/privacy |
| Terms of service | https://nicholai.online/unzip/terms |
| Support | https://nicholai.online/unzip/support |
| Authorized domain | nicholai.online |
| Authorized JavaScript origin | https://nicholai.online (add http://localhost:8080 only while testing locally) |
| Drive Open URL | https://nicholai.online/unzip |
| Default MIME types | application/zip, application/x-zip-compressed |
| Default file extensions | zip |
| OAuth scopes | https://www.googleapis.com/auth/drive.file and https://www.googleapis.com/auth/drive.install |
| Developer name | Open Doors Digital |
| Developer website | https://opendoorsdigital.org |
| Support and developer email | Nicholai@opendoorsdigital.org (change it here and on the three pages if you prefer another) |
| Pricing | Free of charge |
| Category | Productivity |
| Icons | `listing/icon-32.png`, `icon-48.png`, `icon-96.png`, `icon-128.png`; Drive UI integration also takes `public/unzip/icons/icon-16.png` to `icon-256.png` |
| Card banner (220x140) | `listing/card-banner-220x140.png` |
| Cloud project | `amazing-grace-hl` (existing; owned by Nicholai's own account) |
| Screenshots (1280x800) | Made after step 7, because Google requires at least one showing the Drive integration |

The site serves the app at `/unzip` with no trailing slash, so use the
addresses exactly as written above.

## Your steps, in order

The app lives in the existing Cloud project `amazing-grace-hl`, which
Nicholai owns with his own Google account and which already holds Firebase
and the Google sign-in for his websites. Do steps 2 to 10 signed in with that
account, not the shared gulfnexus account.

1. **Done (Dec 17): `nicholai.online` verified in Search Console** under
   gulfnexus with the HTML file method. Keep
   `public/google1afd64b671da5fb1.txt` and its rewrite in `vercel.json`;
   removing them would undo the verification.
2. **Make your own account an owner of `nicholai.online` in Search Console.**
   Google checks that each authorized domain on the consent screen was
   verified by an owner or editor of the Cloud project. Signed in as
   gulfnexus, open Settings > Users and permissions > Add user, enter your own
   address and choose Owner.
3. **Enable three APIs in `amazing-grace-hl`:** Google Drive API, Google
   Picker API and Google Workspace Marketplace SDK. None of them charge for
   this app. No new project is needed.
4. **Update the existing OAuth consent screen** (Google Auth Platform): add
   `nicholai.online` under authorized domains (keep the domains already
   there) and add the two scopes above under Data access. Your own account
   can be a test user while you test. The app name, logo and links on this
   screen belong to the whole project, so people signing in to Open Doors
   Unzip see the same name as people signing in to your websites.
5. **Create the keys in `amazing-grace-hl`:** a new OAuth client ID of type
   "Web application" named "Open Doors Unzip", with the JavaScript origin
   above, and a new API key restricted to HTTP referrer
   `https://nicholai.online/unzip*` and to the Google Picker API only. Leave
   the existing Firebase clients and keys as they are. Copy the project
   *number* from the project dashboard. Send Claude the client ID, the API key
   and the project number; they are public values, not secrets. Claude puts
   them in `public/unzip/config.js` in a pull request for you to merge.
6. **Drive UI integration** (Google Drive API > Drive UI integration): name,
   short and long descriptions from below, icons, Open URL, MIME types and
   extensions from the table. Tick "Shared drives support". Leave "Creating
   files" and "Importing" unticked.
7. **Test:** open https://nicholai.online/unzip, choose a zip from Drive, and
   extract it. Signing in adds the app to Drive's "Open with" menu for your
   account, so test that too. Claude then makes the screenshots.
8. **Marketplace SDK > App configuration:** visibility Public (a Gmail account
   can only publish publicly, so Google reviews it), Individual + Admin
   install, integration "Drive app", the two scopes, developer details and
   trader status (your decision; it shows to users in the European Economic
   Area).
9. **OAuth consent screen:** keep it "In production". If Google asks for brand
   verification, that review covers the whole `amazing-grace-hl` project,
   including your websites' sign-in screen.
10. **Store listing:** paste the text below, upload icons, banner and
    screenshots, add the support links, then press **Submit for review**.
    Google emails the developer email about the review.

## Store listing text

**Short description** (under 200 characters):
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
keeps no copy of your files and never sees your passwords. It can only reach
the files you open with it and the files it creates, not your whole Drive.

Free and ad-free, with no account to create.

**Drive UI integration short description:** Open and extract zip files, including password-protected ones.

**Drive UI integration long description:** Open Doors Unzip shows what's inside a zip file in your Drive, previews files, and extracts the files you choose into a new Drive folder. It also opens password-protected zips. Everything runs in your browser.

## Scope justification

| Scope | Google's sensitivity | Why the app needs it |
| --- | --- | --- |
| `drive.file` | Non-sensitive | Download the zip the user opens with the app, and create the folder and files the user chooses to extract. It can't see other files. |
| `drive.install` | Non-sensitive | Lets Drive show the app in the "Open with" menu for zip files. Gives no file access. |

Text for the consent screen or reviewer:
Open Doors Unzip opens zip files that the user selects in Google Drive and saves
the files the user chooses to extract into a new Drive folder. It uses
drive.file so it can only access those files, and drive.install so it can
appear in Drive's Open with menu. All processing happens in the user's browser;
no file data is sent to or stored on our servers.

Google's Drive scope guide lists `drive.file` as non-sensitive, so the
sensitive and restricted scope verification and third-party security
assessment should not apply. Brand verification of the consent screen still can.

**Demo video outline** (only if Google asks):
1. In Drive, right-click a zip > Open with > Open Doors Unzip.
2. Show Google's consent screen with the two permissions.
3. Browse the list, preview a file, unlock a password-protected zip.
4. Extract to Drive and open the new folder.

## Notes for the reviewer

- No server: the app is static files. Drive calls go from the browser to Google.
- No storage of Google data: the access token lives in page memory only; the
  service worker caches only the app's own files.
- No analytics or advertising on the app's pages.
- The privacy policy includes the Google API Services User Data Policy
  "Limited Use" statement.

## Pre-submission checks

- [ ] Live page loads with styles and opens a local zip.
- [ ] Open with from Drive works for: a normal zip, a ZipCrypto zip, an AES
      zip, a zip in a shared drive, and a zip someone shared with you.
- [ ] Extract lands next to the zip when you own that folder, and in My Drive
      or a picked folder otherwise.
- [ ] A wrong password shows the "didn't work" message and creates nothing.
- [ ] Cancel during a long extraction stops it and links to the partial folder.
- [ ] Works in Chrome, Edge, Firefox and Safari, and on a phone-sized screen.
