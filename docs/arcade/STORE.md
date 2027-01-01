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

## Follow-ups

- Nation Builder, Relay Patrol, Multiverse Arcade, and Matrix of Conscience
  still need deeper score hooks. Nation Builder is a packaged build.
- Google or Microsoft sign-in for the arcade session. This release uses the
  same email session pattern as PDF Signer billing.
- A real-time multiplayer match, beyond the flagged lobby list.
- Stronger checkout idempotency if two cash sessions are opened at once.
- Moderation queue UI for reports.
