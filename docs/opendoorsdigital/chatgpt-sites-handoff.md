# Put the new home and Toolbox pages on opendoorsdigital.org (ChatGPT Sites)

opendoorsdigital.org is served by ChatGPT Sites, so these pages are applied there,
not deployed from GitHub. The draft files are on the main branch:

- Home page: [`public/opendoorsdigital-preview/index.html`](../../public/opendoorsdigital-preview/index.html)
- Toolbox page (`/tools/`): [`public/opendoorsdigital-preview/tools/index.html`](../../public/opendoorsdigital-preview/tools/index.html)
- Shared styles: [`public/opendoorsdigital-preview/site.css`](../../public/opendoorsdigital-preview/site.css)

## What changes

1. **Home page hero:** the main button becomes **Toolbox** and links to `/tools/`.
   (Tonight the live button already reads "Software" and links to `/tools/`; it only
   needs the new label.) "Open command center" stays.
2. **Former white Services section:** black background, neon green text
   (`#39ff14`, lighter `#b9ffa8` for body text), and it now shows the three
   downloadable apps instead of the three services:
   - **Open Doors PDF Signer** (Available now): Sign a PDF `/signature/`,
     Download extension `/pdf-signer-extension.zip`.
   - **Nexus Assist** (Preview): Download preview `/nexus-browser-team.zip`,
     Setup guide `/tools/#nexus-assist`.
   - **Open Doors Unzip** (Coming soon): Learn more `/tools/#unzip`.
   The three service descriptions move into the contact section's text, so
   nothing about the consulting work is lost.
3. **Toolbox page at `/tools/`:** replaces tonight's "Software" page and takes
   over from the ChatGPT Sites toolbox (grace-remote-console) as the app page.
   It keeps everything the Software page listed: PDF signer, Nexus Assist,
   screen recorder, Endpoint Toolkit, AI Workbench, the combined extension,
   and the companion links (setup, integrations and vault, learning). It adds
   Open Doors Unzip (coming soon) and the Meeting Bridge preview.
4. **New logo (header and favicon):** the "OD" badge in the header becomes the
   overlapping-D mini logo (`public/opendoorsdigital-preview/brand/mark.svg`),
   with "Open Doors Digital" beside it in a light weight. The browser tab icon
   becomes `brand/favicon.svg`, with `favicon-32.png`, `favicon-16.png` and
   `apple-touch-icon.png` as fallbacks. Upload these files to the site.

Keep the About page as it is; a separate update for it is waiting on review.

## Steps

1. Open the opendoorsdigital.org project in ChatGPT Sites.
2. Paste the prompt below into ChatGPT.
3. Check the result in a browser at phone and desktop widths: the Toolbox
   button, the black and green apps section, every download link, and `/tools/`.
4. Publish in ChatGPT Sites when it looks right.

## Prompt for ChatGPT

> Update the opendoorsdigital.org site using the draft files in
> https://github.com/NicholaiMadias/profile/tree/main/public/opendoorsdigital-preview
> (index.html for the home page, tools/index.html for /tools/, and site.css).
>
> 1. Home page: change the hero button that now reads "Software" to read
>    "Toolbox", still linking to /tools/. Keep "Open command center".
> 2. Home page: restyle the section that currently has a white background
>    (the Services section) with a black background and neon green text
>    (#39ff14 for headings and buttons, #b9ffa8 for body text). Replace its
>    three service cards with the three app cards from the draft index.html
>    (Open Doors PDF Signer, Nexus Assist, Open Doors Unzip), with the same
>    text, status labels and links. Move the three service descriptions into
>    the contact section text as in the draft.
> 3. Replace the current /tools/ "Software" page with the draft
>    tools/index.html, titled "Toolbox | Open Doors Digital". Keep the site's
>    existing header, navigation, fonts and footer where they already exist,
>    and add "Toolbox" to the main navigation.
> 4. Logo: upload the files in public/opendoorsdigital-preview/brand/ to the
>    site. On every page, replace the "OD" badge in the header with
>    brand/mark.svg (44 x 44 px, empty alt text, "Open Doors Digital" stays as
>    text beside it in a light weight), and set the favicon to
>    brand/favicon.svg with favicon-32.png, favicon-16.png and
>    apple-touch-icon.png as fallbacks, as in the draft index.html head.
> 5. Apart from the header logo and favicon, do not change the About page or
>    any other page. Keep all existing
>    download files and URLs working. Check colour contrast and keyboard focus,
>    and test at phone and desktop widths before publishing.
> 6. Show me the changed pages before publishing.

## Status labels to keep accurate

- PDF Signer: Available now. The Google Drive add-on is in testing
  (pull request #168) and is not on the Marketplace yet.
- Nexus Assist: Preview. Nexus Vault is merged in source (pull request #166)
  but is not in any download. Pages must not say the download includes it; it
  ships only after an independent security review
  (docs/nexus-vault/SECURITY-REVIEW.md).
- Open Doors Unzip: Coming soon (pull request #167).
