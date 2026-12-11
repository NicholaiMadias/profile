# AGENTS.md

## Project scope

This repository may contain websites, learning materials, apps, games, or shared tools for Amazing Grace Home Living, Voice of Jesus Ministry, and OpenDoorsDigital. Use the repository's README, directory structure, and deployment configuration to identify the project affected by the request.
- Amazing Grace Home Living uses AmazingGraceHL.org.
- Voice of Jesus Ministry uses VoiceofJesusMinistry.net.
- OpenDoorsDigital uses OpenDoorsDigital.org as its intended public domain. Its first migration runs on ChatGPT Sites at https://opendoorsdigital.gulfnexus.chatgpt.site.
Verify the repository, app directory, branch, hosting project (Vercel or ChatGPT Sites), and target domain before publishing. Publish changes only to the projects identified in the request.

## Development workflow

- Read this file, any instructions in the directory being changed, and the relevant README before editing. Check Git status and preserve existing user changes.
- Use the existing framework, package manager, lockfile, scripts, and conventions. Keep changes focused on the request and reuse working code and assets.
- Use PowerShell or Git Bash when the repository or Windows workflow calls for it. Use LM Studio or LocalMind for local AI tasks when the project already depends on them or the user requests that setup. Verify availability before relying on them.
- For Chrome or Edge extensions, request only the permissions needed for the feature and verify the affected workflow in the supported browser.
- Keep credentials and private data out of source control, client-side code, and logs. Use environment variables and the repository's existing secret storage.

## Verification

- Run the relevant checks defined by the repository, such as lint, tests, and the production build. Report which checks ran and any blockers.
- For website, LMS, and game changes, test the affected user flow in a browser. Check keyboard and touch controls, layout, and any save or progress behavior when the change affects them.
- Use a GitHub pull request and Vercel preview when the repository has that workflow. When publication is requested, use the configured deployment path and verify the live URL and affected functionality. Report the pull request, preview, or live link as applicable.

## Remote sessions

When working from another device, verify the active host and repository path before running commands or deploying. If host authorization fails, retry through the desktop app's Connections settings with the same ChatGPT account and workspace. Report where it failed and continue any work that can be verified independently.

## Admin access

- Keep public pages accessible without signing in. Require authentication and the appropriate role for admin pages and actions.
- Before changing admin access, identify the existing identity provider and roles. Verify that authorized admins can sign in and that unauthenticated users cannot reach admin data or actions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
