# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Acme Dashboard" — a small React 19 + Vite + TypeScript SPA used as the practice repo for the Claude Code course. It has no backend: all data comes from a static in-repo dataset. Expect the exercises to be exploring, debugging, and extending this app.

## Commands

```bash
npm run dev          # Vite dev server on http://localhost:5173
npm run typecheck    # tsc -b --noEmit
npm run lint         # eslint .
npm run build        # tsc -b && vite build
npm test             # vitest run --passWithNoTests
npm run test:watch   # vitest in watch mode
npm run format       # prettier --write .
```

Run a single test file or a single test:

```bash
npx vitest run src/lib/user-filters.test.ts
npx vitest run -t "filters by role"
```

Prefer the `run-checks` skill (`.claude/skills/run-checks/SKILL.md`) when verifying a change — it runs typecheck → lint → build → tests and reports them uniformly. Note its warning: `npm test` uses `--passWithNoTests`, and all four checks passing does not prove the app behaves correctly. Logic bugs in this repo are intentional and green checks won't catch them.

## Architecture

**Data flow — single chain, no state library.** Every page that shows user data goes through the same path:

```
Page → useUsers() → fetchUsers() → MOCK_USERS
```

- [src/lib/mock-users.ts](src/lib/mock-users.ts) — the dataset: 200 hand-generated `User` records. Marked "do not edit by hand."
- [src/lib/api.ts](src/lib/api.ts) — `fetchUsers()` is a fake backend: resolves `MOCK_USERS` after a 600 ms `setTimeout` so loading states are actually visible in the UI.
- [src/hooks/useUsers.ts](src/hooks/useUsers.ts) — the only data-fetching hook. Returns `{ data, loading, error }` and guards against setting state after unmount via a `cancelled` flag. `DashboardPage`, `UsersPage`, and `DataPage` each call it independently — there is no shared cache, so each page refetches.

When debugging anything data-related, trace this chain rather than looking for a store or a network layer.

**Routing.** [src/App.tsx](src/App.tsx) holds a flat `<Routes>` under one `AppLayout` route: index → Dashboard, plus `users`, `reports`, `data`, `settings`, and a catch-all that redirects to `/`. Adding a page means a route here *and* an entry in `NAV_ITEMS` in [src/components/layout/Sidebar.tsx](src/components/layout/Sidebar.tsx).

**Filtering vs. sorting split.** [src/lib/user-filters.ts](src/lib/user-filters.ts) owns all pure filter logic (`filterUsers`, `parseAgeBound`, the `UserFilters` shape, `DEFAULT_USER_FILTERS`) and is unit-tested in isolation. Sorting is deliberately *not* in that module — it lives in `UsersPage`'s `sorted` memo. `"all"` / `null` are the "no constraint" sentinels; `parseAgeBound` returns `null` for empty/non-numeric input and must preserve `0` as a real bound. Keep new pure list logic in `lib/` so it stays testable without rendering.

**Reports vs. Data.** [src/pages/ReportsPage.tsx](src/pages/ReportsPage.tsx) is an intentional "Coming soon" stub — the build-it-yourself exercise. [src/pages/DataPage.tsx](src/pages/DataPage.tsx) is its reference: a `FIELD_REFERENCE` array documenting every `User` field plus a raw dump of all 200 records, so you can see what's available to build reports from. If you add a field to `User`, add it to `FIELD_REFERENCE` too.

## Conventions

- **Imports use the `@/` alias** for `./src` (configured in both [vite.config.ts](vite.config.ts) and [tsconfig.app.json](tsconfig.app.json)). Use `@/lib/...`, not relative `../../lib/...`.
- **UI is shadcn/ui** ("new-york" style, slate base, CSS variables) in [src/components/ui/](src/components/ui/). These are generated primitives — prefer composing them over editing them, and add new ones with the shadcn CLI ([components.json](components.json) is already configured). Icons come from `lucide-react`.
- **Styling is Tailwind v4** via `@tailwindcss/vite` — no `tailwind.config.js`. Theme tokens are CSS custom properties in [src/index.css](src/index.css) (`--background`, `--sidebar-accent`, …) with a `.dark` block. Use semantic classes (`bg-background`, `text-muted-foreground`) rather than raw colors. Merge conditional classes with `cn()` from [src/lib/utils.ts](src/lib/utils.ts).
- **TypeScript is strict**, including `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (so type-only imports need `import type`), and `erasableSyntaxOnly`. `npm run typecheck` catches an unused variable as an error.
- **Page pattern:** every data page handles `error` with an early return, `loading` with `<Skeleton />` placeholders, and the empty result set with a "No … found" row. Follow that shape for new pages.
- Prettier: 100-column width, double quotes, trailing commas. It ignores `*.md`.

## Tests

Vitest + jsdom + Testing Library, globals enabled, setup in [src/test/setup.ts](src/test/setup.ts) (adds jest-dom matchers). Tests live next to the code they cover (`src/lib/user-filters.test.ts`, `src/pages/UsersPage.test.tsx`).

- Build fixtures with `makeUser({ ...overrides })` from [src/test/factories.ts](src/test/factories.ts) rather than writing full `User` literals — the type has 17 fields.
- Component tests mock the data hook rather than the fake API: `vi.mock("@/hooks/useUsers", …)` with `vi.hoisted`, so no timers or async waiting are needed. See [src/pages/UsersPage.test.tsx](src/pages/UsersPage.test.tsx).
- Query by accessible role/label (`getByLabelText("Min age")`, `getAllByRole("row")`) — the filter controls all have real `<Label htmlFor>` associations, so keep it that way.

## Deliberately planted bugs

The dataset contains ~10 intentional data-quality anomalies (implausible ages, a duplicate email, a malformed email, dates out of order, a `free` plan with nonzero spend, a 99999 spend outlier, whitespace-padded name, `churned: true` alongside `active: true`). They are exercise material, documented in the collapsed "Instructor notes" section of [README.md](README.md). **Do not silently clean them up.** If a task appears to be about finding or handling bad data, that's the point — surface or handle the anomaly, and ask before editing `mock-users.ts` itself.

Similarly, `FACILITATOR.md` is gitignored as a facilitator-only answer key and must never be committed.
