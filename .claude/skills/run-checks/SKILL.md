---
name: run-checks
description: Run the repository's quality checks — typecheck, lint, build, and tests. Use when verifying a change, reproducing a failure, or before declaring work complete. Degrades gracefully when a check (e.g. tests) is not yet configured.
---

# Run Checks

Run the project's checks in order and report each result clearly. Do not attempt fixes here — this skill only reports status.

## Steps

1. **Typecheck** — `npm run typecheck`
2. **Lint** — `npm run lint`
3. **Build** — `npm run build`
4. **Tests** — `npm test` (configured with `--passWithNoTests`, so this passes cleanly even before any test files exist)

## Guidance

- Run each command and capture its exit code and the last ~20 lines of output.
- If a script is missing from `package.json`, note "not configured yet" and continue — do not fail the whole run.
- Summarize the results as a table: check | pass/fail | key message.
- On failure, quote the exact error (file + line) so it can be handed to the `debugger` agent.
- Remember: logic bugs can pass all four checks. A fully green run does not prove the app behaves correctly — reproduce behavior in the browser or add a test when in doubt.
