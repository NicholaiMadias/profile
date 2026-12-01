# Deploying Nicholai.online

The [portfolio repository](https://github.com/NicholaiMadias/profile) deploys through the **amazinggrace/profile** Vercel project. The domain is **nicholai.online**. Voice of Jesus Ministry and Amazing Grace Home Living have their own repositories and deployments.

GitHub Actions workflows have been removed because runner jobs cannot start while the account billing lock is active. Run the repository checks locally before a Vercel preview.

## Local verification

Use Node.js 22.18 or newer:

```sh
npm ci
npm run check
npm run security:audit
npm run dev
```

`npm run check` type-checks, runs the Node tests, produces the Next.js static export in `out/`, and checks that essential pages, arcade routes, downloads, and Nexus preview assets exist. Use `npm run dev` for an interactive local session. To serve the built files instead, use a static file server such as `npx serve out`; `next start` does not serve a static export. A plain static server does not apply Vercel redirects or headers.

## Vercel preview and production

1. Open the **profile** Vercel project and verify the Git remote is `NicholaiMadias/profile`.
2. Use the Next.js preset, repo root, and Node 22.x or newer. Use the checked-in `npm run check` build command in `vercel.json`. The guest portfolio and games do not require provider secrets.
3. Push a review branch. In its preview, check `/profile`, `/blog`, `/arcade`, Code Matrix and Relay Protocol. Confirm the Matrix campaign, standalone game, and story archive all open directly. Test keyboard play, touch controls, and whether progress survives reload where supported. Check the legacy game redirects on Vercel.
4. Merge only after review. Confirm the production domain points to the expected commit and open the public routes. If a release fails, use the previous verified deployment rather than retrying a known-broken commit.

The Vercel build is independent of GitHub Actions. A green Vercel build does not imply that third-party scans or subproject-specific checks ran. Do not re-enable billing-blocked workflows just to obtain a green status.

## Configuration

Vercel applies public redirects and headers from `vercel.json`. The optional Firebase host uses its own `firebase.json`; change both configurations when intentionally updating shared routes. Keep credentials in the appropriate host's configuration, never in the repo or in a public environment variable.
