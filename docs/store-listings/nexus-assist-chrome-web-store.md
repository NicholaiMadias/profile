# Nexus AI: Chrome Web Store listing

Draft fields for the Chrome Web Store Developer Dashboard. Review them before
you paste. This build leaves out the Nexus Vault password manager, which stays
off the store until it has had an independent security review and browser
testing.

## Package

- Build: `npm run package:nexus-store` writes `dist/nexus-assist-store-1.3.0.zip`
  (`manifest.json` at the root). The build removes the vault files,
  the vault link, the `identity` permission, the breach-check host and the
  optional all-sites permission, and fails if any vault reference is left.
- Tests: `node --test tests/nexus-store-build.test.mjs`.

## Store listing tab

**Name:** Nexus AI

**Summary (132 characters max):**
Local AI side panel that reads PDFs, plus a private PDF signer and archive opener.

**Description:**

Nexus AI puts AI models and a coding companion that run on your own
computer into Chrome's side panel. It is free, open source and local-first:
there is no Nexus account and no Nexus server.

What you can do:
- Chat with local models (LM Studio or Ollama) or a cloud provider you set up
  with your own key, through the Nexus companion program on your computer.
- Keep project profiles with the model, limits and instructions for each piece
  of work.
- Attach the current web page's text to a request when you choose, and review
  it before it is sent.
- Run short, same-site browser tasks that click and type for you, with a
  hard stop at password and payment fields and after eight steps.
- Read PDFs on your device, including forms, invoices and leases. The extension
  extracts text, fields and tables so you can summarize the document or review
  proposed form fills. Image-only scans say that text could not be extracted.
  Filling a form waits for your approval and never submits it.
- Sign PDFs on your device: draw or type a signature, add your printed name and
  the date, choose pages and position, and download the signed copy. Rotated
  and cropped pages are supported. The PDF never leaves your computer.
- Open ZIP, RAR, 7z and TAR files on your device: look inside, preview files and
  save only the ones you want.
- Keep a text draft and back it up to your Google Drive or Firebase when you
  choose.

The AI features need the free Nexus companion running on your computer (Node.js
22.9 or later). Setup steps and source code:
https://github.com/NicholaiMadias/profile/tree/main/nexus-public

The PDF signer and Unzip work on their own, with no companion.

**Category:** Developer Tools (Productivity is the alternative)

**Language:** English

**Graphics:**
- Store icon 128x128: `nexus-public/extension/icons/icon128.png`
- Small promo tile 440x280: `docs/store-listings/assets/promo-tile-440x280.png`
- Screenshots: at least one, 1280x800 or 640x400. Not made yet, because they
  need the extension running in Chrome. Suggested shots:
  1. Side panel with a project profile and a chat answer from a local model.
  2. The PDF signer with a signature placed on a page.
  3. The Nexus Toolbox page (host panel) connected to the companion.

**Official URL / homepage:** https://opendoorsdigital.org/tools/

**Support URL:** https://opendoorsdigital.org/#contact

## Privacy practices tab

**Single purpose:**
Nexus AI is a side panel that connects Chrome to AI models and a coding
companion running on the user's own computer, so the user can ask for help with
their work, including opening, preparing and signing documents, without a hosted
service.

Reviewers may read the PDF signer as a second purpose. If the review raises it,
the answer is that signing documents is one of the work tasks the assistant
helps with, and it runs on the same local-first basis. The fallback is to ship
the signer as its own small extension.

**Permission justifications:**

| Permission | Why it is needed |
| --- | --- |
| `storage` | Saves the user's project profiles, a text draft and, only if the user opts in, their signature, on their device. Session storage holds the companion token until the user locks the extension. |
| `activeTab` | When the user clicks Attach page or starts a browser task, gives one-time access to the tab they are looking at. No standing access to any site. |
| `scripting` | Reads the text of that tab, after the user clicks, so they can review it and attach it to a request; and performs the click or typing steps of a browser task the user started on that same site. |
| `sidePanel` | Shows Nexus AI in Chrome's side panel. |
| Host `http://127.0.0.1/*` | Talks to the Nexus companion the user runs on their own computer. Nothing is sent to a remote Nexus server. |
| Host `https://www.googleapis.com/*` | Lets the user back up a text draft to their own Google Drive when they choose. |
| Host `https://firestore.googleapis.com/*` | Lets the user back up a text draft to their own Firebase project when they choose. |

**Remote code:** No. All scripts are in the package, including pdf-lib 1.17.1
(MIT) and pdf.js (Apache-2.0) in `vendor/`. The content security policy is
`script-src 'self'` with a local worker for PDF reading.

**Data usage (tick these):**
- Website content: yes. Page text and the labels of page controls, only when
  the user attaches a page or starts a browser task. Sent to the user's own
  companion on 127.0.0.1 and from there to the AI provider the user set up.
- Authentication information: yes. The companion token and any AI provider key
  the user enters are held in session storage on the device and sent only to
  the user's own companion.
- Everything else (personally identifiable information, health, financial,
  personal communications, location, web history, user activity): no.

**Certifications (all true for this build):**
- Data is not sold to third parties.
- Data is not used or transferred for purposes unrelated to the single purpose.
- Data is not used or transferred to determine creditworthiness or for lending.

**Privacy policy URL:** https://nicholai.online/nexus-assist/privacy
(`public/nexus-assist/privacy.html`; live once this pull request is merged).

## Distribution tab

- Visibility: Public (or Unlisted for a first round with testers).
- Regions: all.
- Pricing: free.

## Test instructions for the reviewer

The PDF signer needs nothing else: open the side panel, choose **Sign a PDF
locally**, pick any PDF, draw a signature, place it and download. The AI
features need the free companion running on the reviewer's computer; steps are
in the README linked above. No test account is needed.

## Before you submit

- [ ] The privacy policy page is live at the URL above (after the merge).
- [ ] Load `dist/nexus-assist-store-1.3.0.zip` unpacked once (extract it, then
      Load unpacked in `chrome://extensions`) and check the side panel, the PDF
      signer and a companion connection.
- [ ] Take the screenshots.
- [ ] Links inside the extension that still point to nicholai.online (the
      MD-102 learning path in the host panel) work, or are updated.
