# Store submissions: PDF Signer add-on and Nexus Assist

Everything Claude could prepare without signing in, paying, accepting terms or
submitting. The steps below are the owner's, in order.

| App | Store | Package | Listing draft |
| --- | --- | --- | --- |
| Open Doors PDF Signer | Google Workspace Marketplace | `workspace-addons/pdf-signer/` (Apps Script, ready for `clasp push`) | [pdf-signer-workspace-marketplace.md](pdf-signer-workspace-marketplace.md) |
| Nexus Assist 1.1.0 (no vault) | Chrome Web Store | `npm run package:nexus-store` writes `dist/nexus-assist-store-1.1.0.zip` | [nexus-assist-chrome-web-store.md](nexus-assist-chrome-web-store.md) |

Policy pages are served by this site on nicholai.online, the domain the Open
Doors Unzip kit also uses, so nothing has to be pasted into ChatGPT Sites:

- https://nicholai.online/pdf-signer (home), `/pdf-signer/privacy`, `/pdf-signer/terms`
- https://nicholai.online/nexus-assist/privacy

Graphics: icons and banners are in `nexus-public/extension/icons/`,
`workspace-addons/pdf-signer/listing/` and `docs/store-listings/assets/`.
Screenshots still need the apps running, so they are part of the test steps.

## Owner steps, in order

1. **Policy pages live**: done on December 17 (pull request 172).
2. **Verify nicholai.online in Google Search Console with your own account**,
   the one that owns the `amazing-grace-hl` project. It is already verified
   under another account; Search Console gives each account its own file or
   tag, and it can be added to the site next to the first one.
3. **Set up the signer in the `amazing-grace-hl` Cloud project**: confirm its
   project number on the dashboard, enable the Google Drive API and the Google
   Workspace Marketplace SDK, and add nicholai.online and the three scopes to
   the consent screen. That screen is shared with your websites' sign-in; see
   the PDF Signer draft before changing its name or links.
4. **Create the Apps Script project and test it**: `clasp login`, `clasp create`
   and `clasp push` in `workspace-addons/pdf-signer/`, or paste the four files
   into a new project at script.google.com. Link it to the Cloud project, deploy
   the web app, install the test deployment, try three PDFs (multi-page,
   rotated, in a shared folder) and take the screenshots.
5. **Submit the PDF Signer**: make a versioned add-on deployment, fill in the
   Marketplace SDK app configuration and store listing, accept the terms and
   submit. Google reviews public apps before they appear.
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
