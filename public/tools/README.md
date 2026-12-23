# Browser Tools

Standalone single-page tools hosted alongside the portfolio. Each lives
in its own folder with an `index.html` so it can be opened directly or
linked from the main site's tools gallery.

| Folder | What it does |
|---|---|
| `excel-vba-to-google-workspace/` | Agent Nexus — paste or drop `.xlsx` / `.xlsm` / `.bas` / `.cls` / `.frm`, get a Google Workspace readiness score, converted Apps Script (V8), a UserForm → HtmlService or Google Forms spec, and Google Sheets rewrites for Excel-only formulas. Optional Gemini 2.5 Flash refactor with a locally-stored key. |
| `gemini-cross-platform-dev-assistant/` | Gemini Mobile & Cloud Studio — lightweight cross-browser (Safari / Firefox / Edge / Chrome) command surface for the same agent flows: GitHub session, Drive / Google One sync, Firebase deploy, Imagen 3 asset generation, code review, repo cleanup, and GitHub Pages deploy. |
| `firebase-dart/` | Flutter / Dart reference client for Firebase Data Connect: users, reviews, upsert builder. Mirrored from a public gist. |
| `enterprise-endpoint/` | Static page for the Enterprise Endpoint Automation Toolkit (see `../../enterprise-endpoint-toolkit/`). |

All of these are **client-side only** — API keys entered in the Gemini
dialogs are stored in the browser's `localStorage` on the user's own
device and never leave it.
