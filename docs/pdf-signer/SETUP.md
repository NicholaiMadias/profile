# Open Doors PDF Signer: website setup

The website signer lives at https://nicholai.online/pdf-signer. Local upload,
self-signing, and copied signing links work with no Google or Microsoft setup.
The steps below are only needed to turn on the optional account features and
the hosted envelope store.

## Architecture

nicholai.online is a Next.js **static export**. Next.js API routes cannot run
in that mode. The small server piece is therefore a **Vercel Function** in
this same project (`api/pdf-signer.js` and `api/pdf-signer/[...path].js`),
not a second deployment and not Neon Postgres.

Why this choice:

- Signers on another device need the in-progress PDF. That cannot be static.
- A Function in the existing `profile` project keeps cost near zero and
  avoids a second domain.
- Envelope records are small. Encrypted **Vercel Blob** is enough; a SQL
  database would add provisioning without helping the first release.
- Local development uses a filesystem store (`.pdf-signer-data/`) so the
  demo does not need Blob.

Rejected alternatives: removing `output: "export"` (would change the whole
site's hosting model), a separate API project (extra deploy and CORS), and
Neon (more secrets and cost for a document blob).

## What Nicholai needs to do

None of these values belong in client code except the public OAuth client IDs.

1. **Create a Vercel Blob store** on the `profile` project (team
   `amazinggrace`) and connect it so `BLOB_READ_WRITE_TOKEN` is set for
   Preview and Production.
2. **Set `PDF_SIGNER_ENCRYPTION_KEY`** to 32 random bytes, base64 or 64 hex
   characters. Example generation: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
   Keep this secret. Rotating it makes existing envelopes unreadable, so
   delete outstanding requests first.
3. **Set `CRON_SECRET` or `PDF_SIGNER_CRON_SECRET`** so the daily cleanup
   cron can delete expired envelopes. Optional: `PDF_SIGNER_RETENTION_DAYS`
   (default 30).
4. **Google Cloud OAuth client** (Web) for the website, separate from the
   Drive add-on if needed:
   - Authorized JavaScript origin: `https://nicholai.online`
   - Local test origin: `http://127.0.0.1:8080`
   - Enable Gmail API, Google Drive API, and Google Picker API
   - Scopes, requested only when used: `openid email profile`,
     `gmail.send` (sensitive; needs Google OAuth verification),
     `drive.file`
   - Put the public client ID, Picker API key, and project number in
     `public/pdf-signer/config.js`
5. **Microsoft Entra app registration** if Outlook send should appear:
   - Platform: Single-page application
   - Redirect URI: `https://nicholai.online/pdf-signer`
   - Delegated permissions: `User.Read`, `Mail.Send`
   - Put the public Application (client) ID in
     `public/pdf-signer/config.js` as `microsoftClientId`

Until those public IDs are filled in, the matching buttons stay hidden.

## Local demo (no Google or Microsoft)

```bash
node scripts/pdf-signer-dev.mjs
# open http://127.0.0.1:8080/pdf-signer
```

Upload a PDF, place a signature field, add a signer email, create the
request, copy the signing link, sign in another tab, then download the
completed PDF from the sender page.

## Follow-ups not in this release

- OneDrive / Microsoft Graph file picker
- Dropbox Chooser
- Proton Drive / Proton Pass (see the pull request: no usable public
  third-party web API yet)
- Optional AI field detection and email drafting with the user's own key
- Opt-in paid server-side storage of user secrets
