# Acme Dashboard — Course Practice Repo

A small React dashboard used throughout the Claude Code course. You'll explore it, fix things, and extend it across the three sessions.

## Prerequisites

- **Node 20+** and npm — or just open it in **GitHub Codespaces** (see below)
- **Claude Code** installed ([docs](https://docs.claude.com/en/docs/claude-code))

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
├── pages/             # Dashboard, Users, Reports, Settings
├── hooks/             # useUsers — loads user data
├── lib/               # api.ts (mock backend), utils.ts
└── types/             # shared TypeScript types
```

## GitHub Codespaces

Click **Code → Create codespace on main**. The devcontainer installs dependencies and the
recommended VS Code extensions (including Claude Code) automatically, then you can run
`npm run dev`.

## Tech stack

React 19 · Vite · TypeScript · Tailwind CSS v4 · shadcn/ui · Vitest
