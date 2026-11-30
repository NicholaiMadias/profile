# Arcade audit and expansion — 2026-11-30

Scope: arcade entry catalog, Matrix of Conscience campaign links and Afterlight bonus mission.

## Findings and changes

| Priority | Finding | Result |
| --- | --- | --- |
| Medium | The recently added Afterlight bonus level had one 18-charge route, with no optional replay challenge. | Added Signal Blackout: the same relay-recovery puzzle with a 16-charge limit matching the shortest complete route. Standard Afterlight remains unchanged. |
| Low | The arcade and campaign journal did not describe the new challenge. | Updated both entry points with the Signal Blackout rules. |
| Low | ESLint's flat config imported `@eslint/js` and `globals` without declaring them, and did not exclude the generated `out/` export. | Declared both lint dependencies and excluded generated `out/` and `dist/` output from lint traversal. |

## Review notes

- Challenge selection and restart use the same board and route validation as the standard mission.
- Existing sector unlock rules and both story endings are unchanged.
- Progress and scores remain local to the player's browser.

## Verification

Verification: `npm run check` passed: TypeScript, 16 test suites, production build and 25 exported-page checks. The Signal Blackout route test reaches the beacon with exactly zero charge. Next uses its TypeScript API path because the CLI emitted empty `--showConfig` output when spawned in this workspace. The repository-wide lint command reports pre-existing diagnostics outside the arcade; all changed arcade files pass targeted lint. CI and production deployment remain pending.
