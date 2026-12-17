# Nexus Vault: security review pack

Prepared December 17, 2026 for an independent security review and browser
testing, before the vault goes to the Chrome Web Store. Nothing here has been
reviewed by anyone outside this project yet.

- Code: `nexus-public/extension/vault-crypto.js`, `vault-model.js`,
  `vault-drive.js`, `vault-fill.js`, `vault.js`, `vault.html`
- Tests: `tests/nexus-vault.test.mjs` (`node --test tests/nexus-vault.test.mjs`)
- Not in the Chrome Web Store build: `npm run package:nexus-store` leaves the
  vault out and fails if any vault reference remains.

## 1. Design summary

| Area | What the code does |
| --- | --- |
| Secrets | Master password (12+ characters, weak ones refused) and a Secret Key: `NX1-` plus 26 base32 characters, 130 random bits from `crypto.getRandomValues`, shown once in an Emergency Kit. |
| Key derivation | `PBKDF2-SHA256(NFKC(password), salt16, 600,000)` → 256 bits; `HKDF-SHA256(SecretKey, salt16, "nexus-vault/secret-key/v1")` → 256 bits; XOR of the two is the key-encryption key (AES-256-GCM, non-extractable). KDF name and iterations are stored in the header; accepted range 100,000 to 10,000,000. |
| Vault key | Random AES-256-GCM key, wrapped with the KEK (AES-GCM, random 96-bit IV, AAD `nexus-vault/1/<vaultId>`). Unwrapped as non-extractable for daily use. |
| Items | Each item is JSON encrypted with the vault key: AES-256-GCM, random 96-bit IV, AAD `nexus-vault/item/<vaultId>/<itemId>`; the decrypted ID must equal the record ID. |
| Local storage | `chrome.storage.local`: the encrypted envelope, the Secret Key in plain text, up to 10 encrypted snapshots, the Drive file ID and settings. |
| Sync | Optional. The encrypted envelope is stored as `nexus-vault.enc.json` in the Drive `appDataFolder` (`drive.appdata` scope only) through `chrome.identity`. Merge rule: per item, the record with the higher `updatedAt` wins; deletion markers win the same way; the header with the higher `keyUpdatedAt` wins. |
| Fill | On a click, the vault asks Chrome for access to the current tab's origin only, re-checks the tab, then injects `fillCredentials` into the top frame. Exact origin first, then parent or subdomain of the saved host; `https` logins never fill `http` pages. |
| Breach check | Optional, per password, on a click: SHA-1, first 5 hex characters to `api.pwnedpasswords.com/range/` with `Add-Padding: true`; the suffix is compared on the device. |
| CSV | Import of Chrome, Google Password Manager, Bitwarden and 1Password CSV; plaintext export after a warning. Cells with `" , CR LF` or a leading `= + - @` are quoted. |
| Other | Auto-lock after 1 to 60 minutes of inactivity (default 5); copy clears the clipboard after 30 seconds; master password change re-wraps the same vault key. |
| Page security | Extension pages run under `script-src 'self'; object-src 'none'`; the vault renders with `textContent` only (no `innerHTML` in vault files). |

## 2. Threat model

**Assets:** item contents (passwords, cards, identities, notes), the master
password, the Secret Key, the vault key while unlocked.

| Adversary | Can | Expected protection |
| --- | --- | --- |
| Someone with a copy of the synced file (Google account or Drive compromise, Google itself) | Read and replace `nexus-vault.enc.json` | Cannot decrypt without both the password and the Secret Key (Secret Key is never synced). Can replace or roll back the file: see findings 2 and 3. |
| Someone with a stolen, unlocked-OS device or a copy of the Chrome profile | Read `chrome.storage.local`, so has the envelope and the Secret Key | Only PBKDF2 (600,000 iterations) on the master password stands in the way: an offline guessing attack. See finding 4. |
| A malicious website | Run script in its own origin; trick the user | Gets credentials only if the user presses Fill on it, and only logins saved for that origin or a parent or subdomain of it. No content script runs on pages otherwise. |
| A network attacker | Watch or alter traffic | Sync and breach check use HTTPS to Google and HIBP. The breach check reveals a 5-character hash prefix and, with padding, little through response size. |
| Malware or another extension with broad rights on the device | Read memory, keystrokes, storage | Out of scope: no browser-based manager defends against this. |
| A person at the screen | Read the unlocked vault, the clipboard | Auto-lock and clipboard clearing reduce exposure; see findings 6 and 7. |

Out of scope for this release: shared vaults, account recovery, a server
component, mobile apps, autofill without a click, passkeys.

## 3. Findings from Claude's pre-review

Severity is Claude's estimate for the reviewer to confirm.

| # | Finding | Severity | Status |
| --- | --- | --- | --- |
| 1 | Fill matched sibling subdomains by a short built-in suffix list, so a login for `alice.github.io` was offered on `evil.github.io` (verified). | Medium | Fixed in this change: only the exact origin, or a parent or subdomain of the saved host, now matches; test added. A full public suffix list would allow wider matching safely later. |
| 2 | Sync metadata is not authenticated: `updatedAt`, `deleted` and `revision` sit outside the ciphertext, and only `version` and `vaultId` are in the header AAD. Someone who can write the Drive file can make old item versions win, mark items deleted, or replay an older header with a larger `keyUpdatedAt`. | Medium | Open. Option: put `updatedAt` and a deleted flag inside each item's AAD, and add a MAC over the header fields with a key derived from the vault key. |
| 3 | Changing the master password keeps the same vault key and Secret Key. Anyone holding an old header, the old password and the Secret Key can still decrypt all items. There is no Secret Key rotation. | Medium | Open. Option: "rotate everything" that makes a new vault key and Secret Key and re-encrypts every item. |
| 4 | The Secret Key is stored in plain text in `chrome.storage.local`, and the Emergency Kit is a plain `.txt` download. Anyone with the device profile needs only to guess the master password. | Low to medium (by design, as in other two-secret managers) | Open. Document clearly; consider printing the kit instead of saving it, and a warning to delete the downloaded file. |
| 5 | CSV export quotes cells that start with `= + - @`, but quoting does not stop spreadsheet formula evaluation. | Low | Open. Choice between prefixing with `'` (changes values on re-import) and a warning to open the file only in a text editor. |
| 6 | The clipboard is cleared after 30 seconds only if the vault page has focus then; it also overwrites anything the user copied since. | Low | Open. Option: compare the clipboard with the copied value before clearing (needs clipboard read permission) or clear on lock. |
| 7 | Auto-lock is a timer in the open vault page. It does not react to system sleep, screen lock or Chrome idle state. | Low | Open. Option: `chrome.idle` with lock on `locked` state. |
| 8 | `http` logins fill on `http` pages of the same host. | Low | Open. Option: warn before filling on `http`. |
| 9 | Code that `chrome.scripting` injects runs in an isolated world that can call `chrome.storage.local`. The injected functions are fixed, but the Secret Key would be reachable from any future content script. | Low | Open. Option: move the Secret Key to a key derived per-device and wrapped, or restrict storage access level. |
| 10 | The password is NFKC-normalized before PBKDF2. Changing this later would lock out existing vaults. | Informational | Keep; record it in the format spec. |

## 4. What the independent reviewer should check

Crypto
- [ ] The two-secret derivation (PBKDF2 output XOR HKDF output) gives the
      intended strength: neither secret alone helps an attacker.
- [ ] PBKDF2-SHA256 at 600,000 iterations is acceptable for the release, and
      the plan to move to Argon2id through the recorded KDF field is sound.
- [ ] Same 16-byte salt is used for PBKDF2 and as the HKDF salt: acceptable?
- [ ] AES-GCM IVs are random 96-bit per encryption; no key sees enough
      encryptions for collision risk.
- [ ] AAD binds wrapped key to vault and items to vault and ID. Findings 2 and 3.
- [ ] `fromBase64`, `validateHeader`, `validateKdf` reject malformed input
      without crashes or downgrades (iterations below 100,000 refused).
- [ ] Secret Key generation is unbiased (`byte & 31` over 256 values).

Storage and sync
- [ ] Nothing secret is written outside `chrome.storage.local`, Drive
      `appDataFolder` and user-chosen downloads.
- [ ] Merge behaviour under conflicting edits on two devices and under the
      malicious-file cases in finding 2.
- [ ] OAuth: only `drive.appdata` is requested; token handling in
      `vault-drive.js` (cached tokens dropped on 401).

Fill and pages
- [ ] Origin matching (finding 1 fix), tab re-check before injection, top
      frame only, no fill without a click.
- [ ] Optional host permission requested per origin at Fill time only.
- [ ] No HTML injection paths in the vault UI (item titles, notes, CSV import).
- [ ] CSP and `manifest.json` permissions are the minimum needed.

Data handling
- [ ] Breach check sends only the 5-character prefix, only on a click.
- [ ] CSV import treats every field as text; export warning is clear
      (finding 5).
- [ ] Auto-lock, clipboard clearing and lock-on-close behave as described
      (findings 6 and 7).

## 5. Automated checks run (December 17, 2026)

| Check | Result |
| --- | --- |
| `node --test tests/nexus-vault.test.mjs` | 17 of 17 pass, including the new shared-hosting case |
| All Nexus extension, signer, store build, add-on and security-boundary tests | 49 of 49 pass |
| `node --check` on every vault file | No syntax errors |
| Search of vault files for `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, string timers, `console` logging | None found |
| Inline scripts or event handlers in `vault.html` | None |
| Network endpoints in vault code | Only `www.googleapis.com/drive/v3`, `www.googleapis.com/upload/drive/v3` and `api.pwnedpasswords.com/range/` |

Not run: a browser, a dependency audit (the vault has no runtime
dependencies), or a fuzzing pass.

## 6. Manual browser test plan

Use a fresh Chrome profile. Load `nexus-public/extension` unpacked. Record
pass or fail and the Chrome version for each step.

Setup and lock
1. Open the side panel, then **Open Nexus Vault**. Try a weak master password:
   it is refused. Create one of 12+ characters.
2. The Emergency Kit shows the Secret Key once. Download it and check the file
   holds the key and vault ID only.
3. Add one login, one note, one card and one identity. Reload the page: the
   vault is locked and items are not shown.
4. Unlock with a wrong password: a plain "incorrect" message, no hint which
   part was wrong. Unlock correctly.
5. Set auto-lock to 1 minute, wait: the vault locks. Close the tab and reopen:
   it is locked.

Fill and copy
6. Save a login for `https://example.com`. Open `https://www.example.com` and
   press Fill: Chrome asks for that one site; the form fields fill.
7. Open a page on another site and confirm the login is not offered.
8. Open a `http://` page of the same site: an `https` login is not offered.
9. Switch tabs between pressing Fill and approving: the vault refuses ("The
   tab changed").
10. Copy a password; after 30 seconds with the vault focused the clipboard is
    empty. Repeat with another window focused and note what happens.

Generator, strength, breach
11. Generate passwords at 8, 20 and 128 characters with each character set.
12. Weak and reused filters list the right items.
13. Breach check on `password123`: a large count. In DevTools Network, the
    request URL holds only 5 hex characters.

Import, export, backup
14. Import a Chrome CSV and a Bitwarden CSV with commas, quotes and line breaks
    in notes; titles with `<b>` show as text.
15. Export CSV: the warning appears first; open the file in a text editor.
16. Export the encrypted backup. In a second Chrome profile, load the extension
    and use the restore form: a wrong Secret Key and a wrong password are both
    refused; the right pair restores every item.

Change password and sync (needs the OAuth client set up, see README)
17. Change the master password: old one fails, new one works, items intact.
18. Turn on Drive sync on two Chrome profiles with the same Google account.
    Edit different items on each, sync both: both edits survive. Delete an item
    on one: it disappears on the other.
19. In Google Drive settings > Manage apps, the app shows hidden app data only;
    the file does not appear in My Drive.

Pages and permissions
20. In `chrome://extensions`, check the permissions listed, and that no site
    access is granted until Fill is used.
21. In DevTools on the vault page, the console shows no CSP errors or messages
    that contain secrets.

## 7. Before a Chrome Web Store listing

1. Independent review of sections 3 and 4, with its findings fixed or accepted
   in writing.
2. The manual test plan passed on current Chrome, and on Brave.
3. Decisions on findings 2 and 3 (they change the file format, so better
   before users have vaults).
4. Google OAuth client and consent screen for `drive.appdata` (non-sensitive
   scope).
5. Then add the vault back into the store build, with its permissions
   (`identity`, the breach-check host, optional site access) justified in the
   listing.
