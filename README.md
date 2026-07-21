# Acme Dashboard — Course Practice Repo

A small React dashboard used throughout the Claude Code course. You'll explore it, fix things, and extend it across the three sessions.

## Prerequisites

- **Node 20+** and npm — or just open it in **GitHub Codespaces** (see below)
- **Claude Code** installed ([docs](https://docs.claude.com/en/docs/claude-code))
- **Recommended:** before the course, watch the first two videos in the
  [Claude Code course playlist](https://www.youtube.com/playlist?list=PLrMw5ZtBlm7iV_bcs7L7FNEiDbMIe5bt1)

## Setup

```bash
git clone <repo-url>
cd claude-code-course-repo
npm install
```

## Run

```bash
npm run dev        # starts the dev server at http://localhost:5173
```

## Scripts

| Command             | What it does                          |
| ------------------- | ------------------------------------- |
| `npm run dev`       | Start the Vite dev server             |
| `npm run build`     | Type-check and build for production   |
| `npm test`          | Run the test suite (Vitest)           |
| `npm run lint`      | Lint with ESLint                      |
| `npm run format`    | Format with Prettier                  |
| `npm run typecheck` | Type-check without emitting files     |

## Project structure

```
src/
├── components/        # UI components (shadcn/ui in components/ui, layout in components/layout)
├── pages/             # Dashboard, Users, Reports, Data, Settings
├── hooks/             # useUsers — loads user data
├── lib/               # api.ts (mock backend), mock-users.ts (dataset), utils.ts
└── types/             # shared TypeScript types
```

## GitHub Codespaces

Click **Code → Create codespace on main**. The devcontainer installs dependencies and the
recommended VS Code extensions (including Claude Code) automatically, then you can run
`npm run dev`.

## Tech stack

React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui · Vitest

## Instructor notes

<details>
<summary>Planted data anomalies (spoilers — students: don't peek!)</summary>

The 200-record dataset in `src/lib/mock-users.ts` contains intentional data-quality
issues for exercises:

| Record(s) | Anomaly |
| --- | --- |
| ids 2, 3, 9, 12, 18 | Implausible ages (8, 105, 100, 9, 12) |
| id 57 | Duplicate email — same address as id 42 |
| id 73 | `lastLogin` (2025-11-02) earlier than `signupDate` (2026-03-11) |
| id 88 | `lastLogin` in the future (2027-01-03) |
| id 104 | `plan: "free"` but `monthlySpend: 49` |
| id 131 | Absurd `monthlySpend` outlier (99999) |
| id 146 | Name padded with whitespace |
| id 158 | Malformed email (`_at_` instead of `@`) |
| id 177 | `churned: true` yet `active: true` with recent, heavy activity |

</details>
