# Project ReMotion – Investigation Portal

Investigate the failure of an AI-assisted rehabilitation robot.

## About

Project ReMotion is a browser-based investigation platform built around a fictional incident.
During a pre-demonstration calibration test, the AI-assisted rehabilitation robot **ReMotion**
loaded the wrong calibration profile and triggered its emergency stop. This application lets an
investigator review the evidence, people, locations, and timeline surrounding the incident, and
build up a working hypothesis about what happened.

This repository contains an existing vanilla-JavaScript (no frameworks used) investigation application. The system is
functional but has accumulated technical debt and inconsistent implementation decisions. Your task
during the course will be to analyse, maintain, refactor, migrate, and extend it.

## Running the application

The project is managed with **npm** and built with **Vite**. You need Node.js 22.12+ (see `.nvmrc`).

```bash
npm ci            # install exact versions from package-lock.json
npm run dev       # Vite dev server with HMR (http://localhost:5173)
npm run build     # type-check (tsc) + production build into dist/
npm run preview   # serve the built dist/ locally
```

There are two pages: `index.html` is the original vanilla TypeScript app (kept for comparison) and
`react.html` is the React version, in which all 5 views are now implemented. React routes live
after the `#`, e.g. `react.html#/evidence/E05` or `react.html#/timeline?person=nova-byte`. See
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the folder structure and routes.

> Don't open the app with VS Code Live Server or by double-clicking `index.html` — the TypeScript
> sources must go through Vite (`npm run dev`), otherwise styles and buttons don't work.

Static files that are fetched at runtime (`data/*.json`, person avatars) live in `public/` and are
copied unchanged into `dist/`.

## Development backend (local only, not deployed)

Since Exercise 6 the React app reads the case data from a small **read-only Node/Express API**
(`server/index.mjs`) during development. It serves the same `public/data/*.json` files as GET
endpoints. It is **dev-only**: the GitHub Pages workflow still deploys only the static frontend,
and production builds read the static JSON files instead.

```bash
npm run dev:all   # API (port 3001) + Vite dev server in one terminal
# or in two terminals:
npm run api       # http://localhost:3001/api
npm run dev       # Vite forwards /api/* to the API (proxy), so no CORS setup is needed
```

Endpoints: `/api/case`, `/api/people`, `/api/locations`, `/api/evidence`, `/api/timeline`,
`/api/evidence/:id`, `/api/people/:id`, `/api/health`.

Simulate real-world conditions by adding parameters to the **page URL before the `#`** (the app
forwards them to every API request), or directly to an API URL:

| Parameter | Effect |
|---|---|
| `?delay=2000` | every response waits 2 s (loading states) |
| `?fail=500` | every request fails with that status (error states) |
| `?fail=500&failOnly=evidence` | only requests for that resource fail |
| `?empty=1` | list endpoints return `[]` (empty states) |
| `?slow=E01&delay=3000` | only the detail request for E01 is slow (request races) |

Example: `http://localhost:5173/react.html?delay=1500#/evidence`.

## Live shared Workspace (WebSockets, dev only)

Since Exercise 7 the same backend also runs a **WebSocket server** at `/ws`
(`server/realtime.mjs`). With `npm run api` + `npm run dev` (or `npm run dev:all`), every open tab
shares one Workspace:

- bookmarks made in one tab appear in all other tabs immediately, without a reload;
- each tab gets a random name (`Investigator-42`), and the Workspace lists who is connected;
- the header shows **Live**, **Reconnecting…** or **Disconnected** (with a **Reconnect** button).

The shared bookmarks live **in server memory only**: restarting the API clears them. Every
incoming message is validated on the server (`server/messages.mjs`). The message types are shared
by browser and server in `src/shared/protocol.ts`. Without a backend (production build / GitHub
Pages) the header shows **Local only** and bookmarks are kept in `localStorage` as before.

Diagram: [`docs/realtime-flow.md`](docs/realtime-flow.md). Test page: `react.html#/sandbox/websocket`.

## Code quality & CI/CD

```bash
npm run lint          # ESLint (fails on any warning)  | npm run lint:fix
npm run format:check  # Prettier check                 | npm run format
npm run typecheck     # TypeScript (strict)
```

- `.github/workflows/ci.yml` runs lint, format check and type check on every push and pull request.
- `.github/workflows/deploy.yml` builds and deploys `dist/` to GitHub Pages on every push to `main`
  (requires *Settings → Pages → Source: GitHub Actions*).

## Features

- **Dashboard** — case summary and key statistics calculated from the loaded case data.
- **Evidence catalogue** — search, filter (by type, person, location, status, relevance), sort,
  bookmark, and open detailed evidence records.
- **People & Locations** — profile cards for the investigation team and the six key locations.
- **Timeline** — chronological view of case events with filtering and links to related evidence.
- **Investigator workspace** — bookmarked evidence, personal notes, and a hypothesis draft form.
  Notes and the hypothesis draft are saved to your browser's local storage. Bookmarks are shared
  live between all open tabs while the dev backend runs, and saved locally otherwise.

## Browser requirements

A recent version of any evergreen desktop browser (Chrome, Firefox, Edge, Safari). JavaScript must
be enabled. The layout targets common desktop and tablet widths.

## Project status

This is an existing brownfield application, not a fresh scaffold. It works for everyday use, but
you should expect to find rough edges, inconsistent patterns, and a handful of bugs as you work
with it — that discovery process is part of the course.
