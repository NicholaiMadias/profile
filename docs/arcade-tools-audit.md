# Arcade and tools audit — 2026-11-29

Scope: the production source for `nicholai.online` in `NicholaiMadias/profile`: arcade entry routes, certification scoring, Quick Click, Noah & Norea, local study notes, and text analysis. This change is prepared for review and does not itself prove production publication.

## Findings and fixes

| Priority | Finding | Result |
| --- | --- | --- |
| High | Noah & Norea drew `noah` before Start initialized it, throwing an exception and terminating the animation loop. | Start, restart, and upgrade continuation schedule one active loop after initialization. Menu/upgrade/game-over screens do not continuously animate; hidden documents cancel pending animation and clear input. |
| High | Certification quiz passed an already multiplied score to a second multiplier: two correct answers out of ten could store 100 XP. | All quizzes pass a score on a ten-answer scale; normalization gives ten points per correct answer. Browser test completed a round with two correct answers and confirmed 20 stored XP. |
| Medium | Account summary used a 200-point maximum despite three games contributing up to 100 each; certification best was absent. | Summary derives the maximum from the game catalog and displays certification best: 300 total. Existing saved bests are preserved because old inflated results cannot be reconstructed from the stored score alone. |
| High | Readable but unwritable storage could overwrite an unsaved session best on the next completed game. | Merge session and stored bests and deduplicate bounded attempt history. |
| Medium | Quick Click polled every 40 ms; notes wrote storage on every keystroke. | Schedule game-event deadlines and batch note writes after 300 ms with blur/background/pagehide/unmount flush and clear/error handling. |
| Medium | Tools command block overflowed the 390 px viewport; pale input text on a pale textarea was hard to read. | Command examples scroll within a keyboard-focusable panel, multiline code uses a real newline, and textareas use the site's dark palette. |
| Low | Text analysis ran synchronously for every edit without an input limit or a tools jump link. | Deferred analysis, a stated 100,000-character limit, busy state, and a jump link. Source link now points to the verified Endpoint Toolbox repository. |

## Verification

- `npm ci` completed with the existing lockfile.
- `npm run check` passed: TypeScript, 31 tests, production build, and 25 exported page/asset checks.
- Chromium verified note persistence, one storage write per typing burst, blur/pagehide flush, download, quota-warning recovery, keyboard Quick Click hit/replay, and absence of the old 40 ms interval.
- Browser completed a ten-question certification round with two correct answers: visible score 20%, stored certification best 20, account maximum 300.
- Text analyzer counted the sample's six words and exposes the input limit. Noah & Norea loaded and entered gameplay without the pre-start exception.
- Hub crawl: 19 internal targets returned successful responses. Nine linked arcade/tools routes rendered at 390 px without page exceptions or horizontal overflow. The tools mobile screenshot was reviewed, including input contrast and contained command blocks.

## Boundaries

No hosting headers or account permissions are loosened. Extension/companion execution, model providers, cloud backups, and complete playthroughs of all campaigns were not tested. Local best scores are practice records, not verified credentials. Existing historical quiz bests are not rewritten. Production verification follows merge/deployment through the existing Vercel workflow.

## Gameplay hardening follow-up

- Extracted the Match-3 engine into a DOM-independent module. Board generation uses finite candidate selection and guarantees a legal move; cascades stop after 20 rounds and refresh to a playable board. Tests include constant/invalid random sources, repeated matches, dead boards, hint correctness, and input immutability.
- Puzzle navigation has one Tab stop, bounded arrows, row Home/End and Ctrl+Home/End. Enter/Space still selects tiles. Round completion focuses a clear result message instead of offering to continue with zero moves.
- Latest `npm run check`: TypeScript, 35 tests, production build, and 25 export checks passed. Chromium completed all 20 moves using hinted keyboard swaps with `Math.random` fixed at zero, confirmed keyboard exit/bounds, and restarted at 390 px without exceptions or overflow.

## Main-branch integration

Merged the concurrent Matrix campaign and JSON Workbench update from `main`, preserving both features and using its `#text-analysis` anchor. The combined tree passes `npm run check` with 40 tests and 25 export checks. Chromium additionally verified long JSON identifier precision, invalid-input feedback, the analyzer anchor, real multiline command examples, and 390 px tools layout. The merge resolves the pull request's tools-page conflict.
