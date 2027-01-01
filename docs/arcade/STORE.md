# Arcade store

The store lives at https://nicholai.online/arcade/store. Points are earned only
by playing. They cannot be bought or gifted for money. There are no ads and no
premium currency.

## What is live

- Server-side points, unlocks, and sessions in the same encrypted store used by
  PDF Signer billing.
- Shared client API at `/arcade/points.js`. Games call
  `NicholaiArcade.report({ game, score, durationMs })`.
- Plausibility checks, duplicate-run rejection, and hourly rate limits.
- Store unlocks with points.
- Cash checkout for non-competitive items when `STRIPE_SECRET_KEY` is set.
- The same donor credit as PDF Signer: $100+ for 50% off up to $50, $150+ for
  75% off up to $75. Each donation over $1 also adds store unlock credit for
  that month, valued on the same donation receipt.
- Hidden level Signal Chamber, with no score or power.
- Play-earned certificates with a verification code. Lookup is
  `/arcade/certificates/<code>` and reads the server record. Certificates
  cannot be bought, including with donor discounts.

## Flagged off

Chat, blogging, clans, and multiplayer stay off until these are set to `1`:

- `ARCADE_FEATURE_CHAT`
- `ARCADE_FEATURE_BLOG`
- `ARCADE_FEATURE_CLANS`
- `ARCADE_FEATURE_MULTIPLAYER`

When chat or blogging is on, players can report and block. Admin removal uses
`ARCADE_ADMIN_SECRET` on `POST /api/arcade/admin/remove`.

## Setup

1. Keep `BLOB_READ_WRITE_TOKEN` and `PDF_SIGNER_ENCRYPTION_KEY`.
2. Keep the donation Stripe keys from PDF Signer so donor credit and receipts
   stay on one account record.
3. For cash unlocks, set `STRIPE_SECRET_KEY` and point a webhook at
   `https://nicholai.online/api/arcade/billing/webhook`. The handler accepts
   `ARCADE_STRIPE_WEBHOOK_SECRET`, or `STRIPE_WEBHOOK_SECRET` if the arcade
   secret is empty.
4. Optional: `DONOR_STORE_CREDIT_VALUE` (default `1`, in dollars).
5. Optional: `ARCADE_ADMIN_SECRET` before turning chat or blogging on.

## Certificates

Each arcade game has one to three milestones based on real play. After a
plausible score is saved, the server issues a certificate for any newly earned
milestone. The printable certificate shows the display name, game, achievement,
date, and verification code. Forged or edited codes are rejected.

Standing rules: no ads, no paid advantages, no premium currency, and original
audio only.

## Follow-ups

- Google or Microsoft sign-in for the arcade session. This release uses the
  same email session pattern as PDF Signer billing.
- A real-time multiplayer match, beyond the flagged lobby list.
- Stronger checkout idempotency if two cash sessions are opened at once.
- Moderation queue UI for reports.
