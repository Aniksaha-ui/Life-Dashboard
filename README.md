# Life Dashboard (Frontend)

A personal "life operating system" web app: money tracking, daily planning, a document vault, a portfolio CMS and an AI-assisted finance workspace in one admin dashboard.

This repository is the **React single-page app**. It talks to the Laravel REST API in the companion repo, **Expense Tracker (Backend)** (`Aniksaha-ui/expense-tracking`).

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Project structure](#project-structure)
- [Architecture notes](#architecture-notes)
- [Adding a new page](#adding-a-new-page)
- [Docker / deployment](#docker--deployment)
- [Further docs](#further-docs)

## Features

Sidebar groups map to routes in [src/routes/index.tsx](src/routes/index.tsx).

**Money**

| Page | Route | What it does |
| --- | --- | --- |
| Accounts | `/account` | Card, bank, cash and mobile-banking accounts with live balances |
| Categories | `/categories` | Expense/income categories |
| Transactions | `/transactions` | Income, expense and deposit ledger, bulk entry, receipt scan (OCR) |
| Transfers | `/transfers` | Account-to-account transfers and withdraw-to-cash |
| Recurring Expenses | `/recurring-expenses` | Daily/weekly/monthly/yearly rules, run one or all due |
| Budgets | `/budgets` | Per-category budgets with warning / exceeded status |

**Life**

| Page | Route | What it does |
| --- | --- | --- |
| Daily Briefing | `/daily-briefing` | One screen of what needs attention today (tasks, habits, bills, expiring documents, budgets at risk), an AI summary card and a natural-language **Quick Add** bar |
| Tasks & Habits | `/tasks-habits` | To-dos with priority/due date, plus daily habit streaks |
| Document Vault | `/document-vault` | Passport, ID, visa, warranty etc. with expiry countdown badges; can link a File Manager file |

**Portfolio** (content for a public portfolio site): Blogs (rich-text editor, preview), Publications, Experiences, Projects, Testimonials, Trainings, Services.

**Tools**

| Page | Route | What it does |
| --- | --- | --- |
| File Manager | `/file-manager` | Folders, uploads, versioning/restore, previews, text editing, zip download |
| Financial Intelligence | `/financial-intelligence` | Forecast, insights, savings goals, month/week comparison, "ask your finances" |
| Reports | `/reports/*` | Financial overview, summary, burn rate, category breakdown, weekly category analysis, account balances; PDF/Excel export |
| Report Delivery | `/report-delivery` | Configure and manually run the emailed report jobs |
| Menu Items | `/menu-items` | Admin UI to define menu entries and assign them to users/roles |

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | React 19, TypeScript 5, Vite 6 |
| Routing | React Router 7 (`createBrowserRouter`) |
| Server state | TanStack Query 5 |
| Client state | Zustand 5 (persisted auth store) |
| Tables / forms | TanStack Table 8, React Hook Form + Zod |
| Styling | Tailwind CSS 4, `clsx`, `tailwind-merge` |
| Charts / 3D | Recharts 3, Three.js |
| Editors / export | CKEditor 5, DOMPurify, html2pdf.js, xlsx |
| HTTP | Axios (one shared instance with interceptors) |
| UI extras | lucide-react icons, react-hot-toast, cmdk |
| Tooling | ESLint 9, Prettier 3 |

## Getting started

Requirements: Node 22+ and a running instance of the backend API.

```bash
npm ci
cp .env.example .env      # then set VITE_BASE_URL (see below)
npm run dev:local         # or: npm run dev  (uses .env.uat)
```

Vite serves the app on http://localhost:5173. Log in with a user that exists in the backend; pages only appear in the sidebar once the user has a matching menu item (see [Architecture notes](#architecture-notes)).

## Environment variables

Vite bakes these into the bundle at build time, so never put secrets here.

| Variable | Purpose |
| --- | --- |
| `VITE_BASE_URL` | Backend API base URL, e.g. `http://localhost:8000/api/` (used by almost every feature) |
| `VITE_API_BASE_URL` | Base URL used by the shared Axios instance in [src/lib/api.ts](src/lib/api.ts) |
| `VITE_IMAGE_URL` | Public storage URL for uploaded images, e.g. `http://localhost:8000/storage/` |
| `VITE_CKEDITOR_LICENSE_KEY` | CKEditor 5 licence key (blog editor) |
| `VITE_HIDDEN_ROUTES` | Comma-separated route patterns to hide |

> Heads-up: `VITE_BASE_URL` and `VITE_API_BASE_URL` are both read by the code, and `.env.example` only lists the latter. Set both to the same URL until they are unified.

`npm run dev` / `build` copy `.env.uat` (or `.env.uat.build`) to `.env` through [scripts/prepare-env.mjs](scripts/prepare-env.mjs); `dev:local` / `build:local` copy `.env.dev.local`, which you need to create yourself (it is git-ignored).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server using the UAT env file |
| `npm run dev:local` | Dev server using `.env.dev.local` |
| `npm run build` | Production build (UAT) into `build/`, then export via `scripts/export-build.mjs` |
| `npm run build:local` | Same, with the local env file |
| `npm run preview` | Serve the built app |
| `npm run lint` | ESLint |
| `npm run format` / `format:check` | Prettier write / check |

There is no frontend test runner configured yet.

## Project structure

```
src/
├── App.tsx / main.tsx      # entry, providers (React Query, router, toaster)
├── routes/                 # route table: AuthGuard → AppLayout → MenuRouteGuard → pages
├── layouts/                # AppLayout, Sidebar, Header, MobileBottomNavigation
├── features/               # one folder per domain
│   └── <feature>/
│       ├── <Feature>Page.tsx
│       ├── api/            # Axios calls (queries.ts)
│       ├── hooks/          # React Query hooks
│       ├── components/     # feature-only UI
│       ├── types/          # API/domain types
│       └── index.ts        # public exports
├── components/             # shared UI: DataTable, Modal, Drawer, DatePicker, MetricCard, ...
├── hooks/                  # useApi, useMenuPermissions, useDashboardFilters
├── lib/                    # api.ts (Axios instance), toast.ts
├── stores/                 # authStore.ts (Zustand)
├── utils/ types/ data/     # helpers, shared types, static data
scripts/                    # env switching + build export
docs/                       # feature docs and release notes
```

## Architecture notes

- **Auth.** Login stores the JWT in a cookie and the Zustand auth store; the Axios request interceptor sends it as `Authorization: Bearer …`. A 401 ends the session and redirects to `/login` ([src/lib/api.ts](src/lib/api.ts)). `AuthGuard` protects the app, `GuestGuard` protects `/login`.
- **Menu-based permissions.** After login the app loads `GET /my-menu-items`. `MenuRouteGuard` only lets a user open routes that have a menu item assigned to them, and the sidebar is built from the same list. The index route restores the last visited authorised page. A new page therefore needs a `menu_items` row on the backend, not just a route.
- **Data fetching.** Each feature keeps raw API calls in `api/`, wraps them in React Query hooks in `hooks/`, and the page component only consumes the hook.
- **Responsive.** Sidebar collapses on desktop and becomes a drawer plus bottom navigation on mobile.

## Adding a new page

1. Create `src/features/<name>/` with the page, `api/`, `hooks/` and `index.ts`.
2. Register the route in [src/routes/index.tsx](src/routes/index.tsx).
3. Add the sidebar entry in [src/layouts/Sidebar.tsx](src/layouts/Sidebar.tsx).
4. Add a `menu_items` row on the backend (migration, or the **Menu Items** page) so users can reach it.

## Docker / deployment

```bash
docker compose up --build        # serves the SPA through nginx on http://localhost:8080
```

[Dockerfile](Dockerfile) is a two-stage build (Node 22 build, then nginx 1.27 serving `build/` with SPA fallback and immutable asset caching). Override the compiled API/image URLs with `LIFE_DASHBOARD_API_URL`, `LIFE_DASHBOARD_IMAGE_URL` and `LIFE_DASHBOARD_PORT`. The Dockerfile sets only `VITE_BASE_URL`; if the shared Axios instance must also point at it, add `VITE_API_BASE_URL` as a build arg too.

## Further docs

- [docs/life-dashboard-mvp-features.md](docs/life-dashboard-mvp-features.md): Tasks & Habits, Document Vault and Daily Briefing, including backend tables/routes.
- [docs/release-notes/](docs/release-notes/): per-release notes.
