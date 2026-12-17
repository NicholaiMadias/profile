# Store submissions: PDF Signer add-on and Nexus Assist

Everything Claude could prepare without signing in, paying, accepting terms or
submitting. The steps below are the owner's, in order.

| App | Store | Package | Listing draft |
| --- | --- | --- | --- |
| Open Doors PDF Signer | Google Workspace Marketplace | `workspace-addons/pdf-signer/` (Apps Script, ready for `clasp push`) | [pdf-signer-workspace-marketplace.md](pdf-signer-workspace-marketplace.md) |
| Nexus Assist 1.1.0 (no vault) | Chrome Web Store | `npm run package:nexus-store` writes `dist/nexus-assist-store-1.1.0.zip` | [nexus-assist-chrome-web-store.md](nexus-assist-chrome-web-store.md) |

Policy pages for opendoorsdigital.org (paste into ChatGPT Sites, like the home
and Toolbox pages):

- `/privacy/pdf-signer/`: `public/opendoorsdigital-preview/privacy/pdf-signer/index.html`
- `/privacy/nexus-assist/`: `public/opendoorsdigital-preview/privacy/nexus-assist/index.html`
- `/terms/`: `public/opendoorsdigital-preview/terms/index.html`

Graphics: icons and banners are in `nexus-public/extension/icons/`,
`workspace-addons/pdf-signer/listing/` and `docs/store-listings/assets/`.
Screenshots still need the apps running, so they are part of the owner's test
steps.

## Owner steps, in order

1. **Publish the policy pages** on opendoorsdigital.org: the two privacy pages
   and the terms page, with the home and Toolbox pages. Both stores check these
   links.
2. **Verify opendoorsdigital.org in Google Search Console** with the Google
   account that will own the Cloud project. The HTML tag method works if
   ChatGPT Sites lets you add a tag to the page head; otherwise it needs a DNS
   TXT record.
3. **Create a Google Cloud project** (free) and enable the Google Drive API and
   the Google Workspace Marketplace SDK. Set up the OAuth consent screen as
   External with the fields in the PDF Signer draft.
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

Costs: none apart from the US$5 Chrome Web Store fee. The Cloud project,
OAuth consent and Marketplace listing are free at this size.

Not included on purpose: the Nexus Vault password manager (needs an independent
security review and browser testing first) and Open Doors Unzip (its own
Marketplace draft is in `docs/open-doors-unzip/MARKETPLACE.md`).
