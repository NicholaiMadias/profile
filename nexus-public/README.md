# Nexus AI 1.3.0

Previously released as Nexus Assist.

This is a local-first, experimental Chrome extension and companion. It is not a
hosted account service. The included PDF tool adds a visible mark locally; it
does not provide identity verification, cryptographic signatures, or signing
requests.

## Install

1. Extract this ZIP into a folder you control. Node.js 22.9+ and Chrome or Brave are
   required.
2. Open `chrome://extensions` in Chrome or `brave://extensions` in Brave, enable Developer mode, select **Load unpacked**,
   and choose the extracted `extension` folder. Copy its extension ID. A ZIP
   cannot be installed by clicking it; Chrome Web Store distribution is not
   included.
3. Open a terminal in the extracted `companion` folder and run `npm ci`.
   Start the companion with your own extension ID and workspace:

   ```powershell
   npm start -- --extension-id YOUR_EXTENSION_ID --cwd 'C:\path\to\your\workspace'
   ```

4. Open the extension and enter the temporary companion token shown in the
   terminal. The token grants access to your local workspace; keep it private.
   The companion binds to loopback and should not be exposed publicly.

The toolbar opens the side panel where supported and falls back to an extension tab if the side panel is unavailable.

## Read a PDF

PDF reading works without the companion. Open a PDF tab, follow a PDF link, or
choose a file. The extension extracts text, labeled fields and tables on your
device with Mozilla pdf.js. You can attach that text to chat, or propose fills
for the current web form. Review every value before you approve the fill. The
form is never submitted automatically. Image-only scans report that text could
not be extracted.

The PDF signer also works without the companion. Choose a PDF, draw or type a
signature, optionally add your printed name and today's date, choose the pages
(for example `1, 3-4, last`) and placement, and download a copy. Rotated and
cropped pages are supported. You can choose to remember the signature in this
Chrome profile and forget it again at any time. PDF contents, signature and
output remain on your device. Check the resulting file. An existing digital
signature may be invalidated.

## Unzip

The Unzip tool works without the companion. It opens ZIP, RAR, 7z, TAR, GZ, BZ2
and XZ files, previews what's inside, and saves the files you choose to your
computer. Password-protected ZIP and RAR files are supported; password-protected
7z files and archives split into parts are not. Nothing is uploaded.

The `extension/unzip` folder is generated and is separate from the Open Doors
Unzip website in `public/unzip`, which opens ZIP files from Google Drive.

## Nexus Vault password manager

Open **Nexus Vault** from the side panel. The vault is a free, zero-knowledge
password manager:

- Create a master password (12+ characters). The extension also makes a
  **Secret Key** and shows it once as an Emergency Kit. You need both to open the
  vault on another device; nobody can recover the vault if both are lost.
- Items (logins, secure notes, payment cards, identities) are encrypted one by
  one on your device with AES-256-GCM. The key is derived from the master
  password (PBKDF2-SHA256, 600,000 iterations) combined with the Secret Key
  (HKDF). Only ciphertext is stored in Chrome or uploaded.
- Password generator, weak and reused password report, and an optional breach
  check that sends only the first 5 characters of the password's SHA-1 hash to
  Have I Been Pwned.
- **Fill** puts a saved login into the current tab's sign-in form. Chrome asks
  you to allow that one site the first time. Copy clears the clipboard after
  30 seconds where the browser allows it.
- The vault locks after inactivity (1 to 60 minutes, default 5).
- Import logins from a Chrome, Google Password Manager, Bitwarden or 1Password
  CSV. Export an encrypted backup at any time, or a plaintext CSV after a
  warning.

The vault is not in the public download or the Chrome Web Store build until it
has had an independent security review. To try it, load `nexus-public/extension`
from a clone of this repository as an unpacked extension.

### Google Drive sync (optional)

Sync stores the encrypted vault in the hidden app folder of your own Google
Drive (`drive.appdata` scope only; the extension cannot see your other files).
It needs a Google OAuth client for your extension, which only the publisher can
create:

1. Give the extension a stable ID (add a `key` to `manifest.json`, or publish it
   to the Chrome Web Store and use that ID).
2. In Google Cloud console, enable the Google Drive API, configure the OAuth
   consent screen, and create an OAuth client of type **Chrome extension** with
   that ID.
3. Add to `manifest.json`:

   ```json
   "oauth2": {
     "client_id": "YOUR_CLIENT_ID.apps.googleusercontent.com",
     "scopes": ["https://www.googleapis.com/auth/drive.appdata"]
   }
   ```

Without these steps the vault works on one device with encrypted backup files.

Security notes: this is an early build. Have the cryptography independently
reviewed before recommending it to others. Argon2id (as in the design plan) is
not available in WebCrypto; the vault header records its key derivation
settings so a reviewed Argon2id build can be added later without breaking
existing vaults. Passkeys and Android/iOS autofill are not included yet.

## Models and coding tasks

New profiles default to LM Studio. Load a chat model and start its Developer server on port 1234. Connect the companion, select LM Studio, click **Refresh local models**, choose a returned Model ID, and save the profile. Discovery uses the server configured on the companion. Existing saved profiles retain their provider. Ollama is optional. Run `ollama pull qwen2.5:7b` and keep Ollama running when selecting that provider. Confirm the saved provider when sending a request. LM Studio and Ollama require a
running local server and a model ID; OpenAI, Gemini and DeepSeek require your
own API keys. For example, to put your own key in the local encrypted vault:

```powershell
node vault.mjs set openai
npm start -- --extension-id YOUR_EXTENSION_ID --cwd 'C:\path\to\your\workspace' --integrations openai
```

Use `gemini` or `deepseek` for those providers. Do not paste credentials into
chat, the browser page, or a repository. The companion forwards prompts and
explicitly attached page text to the provider you select. Provider data
retention policies apply.

The host controls use your own installed and authenticated Codex. PowerShell
is disabled unless you start the companion with `--terminal`. Cline support is
disabled by default; enable it with `--enable-cline --cline-bin
C:\absolute\path\to\cline.exe`, and configure a provider and model in Cline
separately. Cline runs with auto-approval and can change files and run commands
using your account's permissions. Stopping it may not stop its child processes.
Its history and your local agent's own data-retention policies are separate
from this extension.

The experimental browser agent can click and type in the active tab after you
start a task and explicitly select its provider. It sends page headings and
control labels to that provider and performs up to eight actions without
further confirmation. It stops on cross-origin navigation and blocks common
password, payment, and secret fields, but these checks are not complete. Page
content can mislead a model into unintended actions, including form submissions.
Do not use it with accounts, pages, or data where a mistake would be harmful.
Stop cannot undo actions already performed.

Open a text file in the side panel and attach it to a chat request when you want
AI assistance. Copy the answer into the editor, review it and choose Save locally
or Download file. A local save keeps one draft in the current Chrome profile.
Drive and Firebase are optional manual backups. Use a short-lived Google OAuth
access token with the Drive `drive.file` scope or a Firebase Auth ID token from
your own project. Firebase rules must permit creating documents in
`nexusDrafts`. Backups are write-only from the sidebar. Retrieve them through
Drive or your Firebase project.

For Gemini, DeepSeek or Claude, you can also set a temporary API token in the
sidebar after saving the provider profile. Lock clears that token. OpenAI
continues to use the host vault or environment.
Do not treat this experimental build as a substitute for a reviewed production
signing or automation service.

The package license is included in `LICENSE`. The companion includes
BSD-3-Clause-licensed source; see `companion/LICENSE`. The PDF libraries'
licenses are included in `extension/vendor` (pdf-lib MIT, pdf.js Apache-2.0).

## Nexus Lite in the sidebar

Nexus Lite is the local Nexus model: Qwen3 running on the companion computer,
with its own system prompt. It answers simple tasks itself (short summaries,
rewording, checklists and tables, tagging, pulling fields out of text, status
notes) and says when Claude, ChatGPT, Gemini or Grok should take over. It runs
on your computer, so it needs no API key and costs nothing per message. New
installs start with a Nexus Lite profile.

1. In LM Studio, download Qwen3 4B (Q4_K_M) on a laptop or desktop, load it and
   start the Developer server on port 1234. Ollama works too: set the profile's
   base URL to `http://127.0.0.1:11434/v1`.
2. Connect the companion, choose **Nexus Lite · local, free** in **Project
   profiles**, click **Refresh local models**, pick the Qwen model ID and save.
3. Ask as usual. When Nexus Lite says a task needs another model, a
   **Switch to** button selects your saved Claude, ChatGPT (OpenAI) or Gemini
   profile. Nothing is sent until you confirm the provider and press Send.

The prompt lives in `companion/bridge/nexus-lite.mjs` and is a copy of
`local/nexus-lite/system-prompt.txt` in the agent repository (v2, Dec 17, 2026).
This changes the prompt only; the model's weights are not changed.

## Claude in the sidebar

Choose **Claude · cloud, $10 monthly cap** as a profile's provider to chat with
Claude in the sidebar, next to OpenAI (ChatGPT's API) and your local Nexus
model. The browser agent can use the same profile. Claude needs your own
Anthropic API key from the Claude Console; a Claude.ai subscription does not
include API use.

1. Store the key in the encrypted vault and start the companion with it:

   ```powershell
   node vault.mjs set anthropic
   npm start -- --extension-id YOUR_EXTENSION_ID --cwd 'C:\path\to\your\workspace' --integrations anthropic
   ```

   Or skip the vault: save the Claude profile, then paste the key into
   **Temporary API token** in the sidebar. Lock clears it.
2. In **Project profiles**, choose the Claude provider and enter a model ID:
   `claude-haiku-5-5` (cheapest), `claude-sonnet-5-5` or `claude-opus-5-5`
   (most capable of the three). The price list in
   `companion/bridge/claude-cap.mjs` has a few more; any other ID is refused
   because the companion can't price it.
3. Set **Reasoning** to Low for everyday chat. Higher settings let Claude think
   longer, which uses more of the output limit and costs more.

**Spending cap.** Every Claude request, chat or browser-agent step, first
reserves its largest possible cost (the whole request counted as tokens, plus
the full output limit) in a ledger on this computer, and is refused if that
would take the month past $10 (America/New_York calendar months). After the
reply, the reservation is replaced by the cost Anthropic reports. A request that
fails before Claude runs (for example a wrong key) is released; a timeout keeps
its reservation. If the ledger can't be read, Claude is paused until you fix or
remove the file. **Connect bridge** shows this month's Claude spend.

- Ledger: `%USERPROFILE%\.nexus-assist\claude-ledger.json` (Windows) or
  `~/.nexus-assist/claude-ledger.json`; set `NEXUS_CLAUDE_LEDGER` to move it.
- `NEXUS_CLAUDE_MONTHLY_CAP_USD` can lower the cap on this computer. It cannot
  raise it above $10.
- The ledger counts only this companion. The monthly spend limit in your
  Anthropic Console is the backstop across every tool that uses the key.
- For `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-opus-5` and
  `claude-fable-5-2`, requests turn on Anthropic's server-side fallback: if
  Claude declines a request, the API can rerun it once on another Claude model
  in the same call. Both runs can be billed, so the reservation covers both and
  is kept whole when that happens.

## Markdown Review Studio

The ZIP also includes `review-studio.mjs` and `REVIEW-STUDIO.md`.
Use `node review-studio.mjs open plan.md feedback.md` to annotate a Markdown
plan in a local browser, then `node review-studio.mjs summarize feedback.md
summary.md` to preserve and organize exported feedback. Review Studio runs
with the unmaintained third-party `markdown-review@0.0.9` package, fetched by
npm on first use. This review workflow never automatically applies code changes.
