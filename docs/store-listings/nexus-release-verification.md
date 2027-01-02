# Nexus release acceptance checks

Use a clean checkout of the intended release commit (not a mutable working tree). Run `npm ci`, then `npm test`. The release verifier checks the installed PDF.js, pdf-lib and fflate versions against the lockfile, constructs the canonical artifact from the existing allowlist and build transformations, and requires byte-identical ZIPs. The store build now uses the same fixed timestamp as the preview build.

```sh
npm run package:nexus
npm run verify:nexus -- preview public/downloads/nexus-assistant-preview.zip
npm run package:nexus-store
npm run verify:nexus -- store dist/nexus-assist-store-<manifest-version>.zip
```

Download the deployed preview ZIP separately and run the same preview command against that file. For store submission, verify the exact ZIP to upload and retain its SHA-256 and the commit hash. An older store archive with nondeterministic timestamps must be regenerated using its original release source or reviewed separately; do not mark it a strict match. Chrome Web Store may repackage/sign an archive as CRX, so do not compare a signed CRX directly to the ZIP: verify the installed store version and contents against the recorded upload separately. Verify in Chrome with synthetic inputs: PDF extraction, real page preview and signing, downloaded signed PDF reopens, protected form fields remain untouched, provider confirmation and local companion response. A successful package checksum is not a browser test or evidence of store approval. Do not release the password vault until its independent review.
