# Open Doors Unzip

A free, ad-free zip viewer and extractor. It opens zip files from the user's
computer or from Google Drive, previews files inside them, and extracts all or
selected files to a new Drive folder or to the computer. Password-protected zips
(ZipCrypto and AES-128/192/256) open after the user types the password.

Everything runs in the browser. There is no app server, no database and no
paid API, so hosting it costs nothing beyond the static site it sits on.

## Where the code is

| Path | What it is |
| --- | --- |
| `public/unzip/index.html`, `styles.css` | The page |
| `public/unzip/app.js` | Page controller: open, browse, preview, unlock, extract |
| `public/unzip/archive.js` | Zip core with no browser or Google dependencies. Reusable in the Nexus AI extension |
| `public/unzip/drive.js` | Google sign-in, Drive download and upload, Google Picker |
| `public/unzip/config.js` | Client ID, API key and project number (empty until set up) |
| `public/unzip/sw.js`, `manifest.webmanifest` | Installable app and offline support |
| `public/unzip/privacy.html`, `terms.html`, `support.html` | Privacy policy, terms and help pages for the Marketplace listing |
| `public/unzip/vendor/zip/` | zip.js 2.27.0 browser build (BSD-3-Clause), copied by `scripts/vendor-zipjs.mjs` |
| `tests/open-doors-unzip.test.mjs` | Tests, run with `npm test` |
| `docs/open-doors-unzip/MARKETPLACE.md`, `listing/` | Listing text, values, scope justification, owner checklist, icons and banner |

The app is served from `/unzip/` by this site's static export. It needs no
build step of its own; `npm run build` copies `public/unzip/` into `out/unzip/`.

## What works without any Google setup

With `config.js` empty, the Drive buttons stay hidden and the app works on local
files: drop a zip on the page, browse it, preview text, images, PDFs, audio and
video, unlock it with a password, and save files to the computer. In Chrome and
Edge, "Download" with several files writes them into a folder you pick, keeping
the zip's folder layout. Other browsers download the files one by one.

Try it locally:

```bash
npm run build && npx http-server out -p 8080
# then open http://localhost:8080/unzip
```

## Safety limits

`archive.js` protects the user's device and Drive from hostile archives:

- Entry names are cleaned so nothing can be written outside the new folder
  (`../`, absolute paths, drive letters and control characters are removed).
- An archive with more than 20,000 entries is refused.
- Each file is capped at 2 GB and each extraction run at 8 GB. The cap is
  enforced on the decompressed bytes, not on what the zip header claims.
- A file that expands more than 1,000 times over and past 50 MB is treated as a
  possible zip bomb and skipped.
- A password is checked on the smallest locked file before a long extraction
  starts, and it is never stored or sent anywhere.

Change the numbers in `DEFAULT_LIMITS` if needed.

## Google Drive setup (owner steps)

The ordered steps, with every value filled in for https://nicholai.online/unzip,
are in [MARKETPLACE.md](MARKETPLACE.md). None of them cost money for this app:
the Drive API, the Picker API and the Marketplace SDK have no charge, and the
app has no server. Once the client ID, API key and project number are in
`public/unzip/config.js`, the Drive buttons appear.

The host serves the app at `/unzip` without a trailing slash, so the pages use
absolute `/unzip/...` paths, and `vercel.json` sends a `Service-Worker-Allowed`
header so the offline worker can cover `/unzip`.

## How the Drive flow works

- From Drive's **Open with** menu, Drive opens `/unzip?state={...}` with the
  file ID. The page shows "Open from Google Drive"; the click starts Google's
  sign-in popup (browsers block popups that don't follow a click).
- From the page itself, **Choose a zip from Google Drive** opens the Google
  Picker. Picking a file gives the app access to that one file.
- **Extract to Google Drive** asks where to put the files: next to the zip (when
  the app may write there), in My Drive, or in a folder picked with the Picker.
  It creates one new folder named after the zip and rebuilds the zip's folders
  inside it. Large files use resumable uploads, and rate-limit errors are retried.
- The app asks for `drive.file`, so it can't see the rest of the user's Drive,
  and `drive.install`, which only lets Drive list it under "Open with" for zip
  files (this also makes "Open with" testable before the Marketplace listing).

## Updating zip.js

```bash
npm install @zip.js/zip.js@latest
node scripts/vendor-zipjs.mjs
npm test
```

## Next steps not built yet

- **Create password-protected zips.** zip.js can write AES-256 zips; a
  "Zip these files" action could be added to local mode and Drive mode.
- **Nexus AI extension feature.** `archive.js` and the vendored zip.js can be
  copied into `nexus-public/extension/`. The extension's CSP will need
  `'wasm-unsafe-eval'` for the zip.js WASM module, or use the `-native` build.
- **Other formats** (7z, RAR, tar.gz) need other libraries and are not handled.
