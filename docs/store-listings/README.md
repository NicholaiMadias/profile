# Store submissions: PDF Signer add-on and Nexus Assist

Everything Claude could prepare without signing in, paying, accepting terms or
submitting. The steps below are the owner's, in order.

| App | Store | Package | Listing draft |
| --- | --- | --- | --- |
| Open Doors PDF Signer | Google Workspace Marketplace | `workspace-addons/pdf-signer/` (Apps Script, ready for `clasp push`) | [pdf-signer-workspace-marketplace.md](pdf-signer-workspace-marketplace.md) |
| Nexus Assist 1.1.0 (no vault) | Chrome Web Store | `npm run package:nexus-store` writes `dist/nexus-assist-store-1.1.0.zip` | [nexus-assist-chrome-web-store.md](nexus-assist-chrome-web-store.md) |

Policy pages are served by this site on nicholai.online, the domain the Open
Doors Unzip kit also uses, so nothing has to be pasted into ChatGPT Sites:

- https://nicholai.online/pdf-signer (home), `/pdf-signer/privacy`, `/pdf-signer/terms`, `/pdf-signer/support`
- https://nicholai.online/nexus-assist/privacy

Graphics: icons and banners are in `nexus-public/extension/icons/`,
`workspace-addons/pdf-signer/listing/` and `docs/store-listings/assets/`.
Screenshots still need the apps running, so they are part of the test steps.

## Owner steps, in order

1. **Policy pages live**: done on December 17 (pull request 172).
2. **Make your own account an owner of nicholai.online** in Google Search
   Console: signed in as the account that verified it, add your own account
   under Settings, Users and permissions. This one step covers the signer and
   Open Doors Unzip.
3. **Create the Open Doors PDF Signer Cloud project** with your own account
   (free; accepting Google Cloud's terms), enable the Google Drive API and the
   Google Workspace Marketplace SDK, and set up its OAuth consent screen as
   External with the fields in the PDF Signer draft. Open Doors Unzip gets its
   own Open Doors Digital project, and amazing-grace-hl is not changed.
4. **Create the Apps Script project and test it**: `clasp login`, `clasp create`
   and `clasp push` in `workspace-addons/pdf-signer/`, or paste the four files
   into a new project at script.google.com. Link it to the Cloud project, deploy
   the web app, install the test deployment, try three PDFs (multi-page,
   rotated, in a shared folder) and take the screenshots.
5. **Submit the PDF Signer**: follow
   [pdf-signer-submit-checklist.md](pdf-signer-submit-checklist.md). Make a
   versioned add-on deployment, fill in the Marketplace SDK app configuration
   and store listing, accept the terms and submit. Google reviews public apps
   before they appear. The website signer also needs the envelope store and,
   if Gmail send is enabled, Google verification for the sensitive
   `gmail.send` scope. Outlook send needs an Entra app registration.
6. **Register as a Chrome Web Store developer**: a one-time US$5 fee and the
   developer agreement, at the Chrome Web Store Developer Dashboard.
7. **Test and submit Nexus Assist**: extract the store ZIP, load it unpacked in
   Chrome, check the side panel, signer and companion connection, take the
   screenshots, then upload the same ZIP, fill in the listing and privacy tabs
   from the draft and submit.

Costs: none apart from the US$5 Chrome Web Store fee. The OAuth consent and
Marketplace listing are free, and these APIs cost nothing at this size.

Not included on purpose: the Nexus Vault password manager (needs an independent
security review and browser testing first) and Open Doors Unzip (its own kit is
in `docs/open-doors-unzip/MARKETPLACE.md`).
