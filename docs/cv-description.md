# CV description: Life Dashboard

## Project entry (use this on the CV)

**Life Dashboard: Full-Stack Personal Finance & Productivity Platform** | Solo project
*React 19, TypeScript, Vite, TanStack Query, Tailwind CSS 4, Laravel 13, PHP 8.3, MySQL, JWT, Docker, Nginx*

- Designed and built a full-stack web app (about 31k lines of TypeScript, 16k lines of PHP) that combines expense tracking, budgeting, reporting, task/habit tracking, a document vault and a portfolio CMS in one dashboard.
- Built a Laravel REST API with a service-layer architecture, 32 Eloquent models, 42 migrations and more than 150 endpoints. Money is stored as `decimal(12,2)`, and every balance change runs in a database transaction with a balance check, so ledger history stays consistent and is never deleted.
- Implemented custom JWT authentication with a token blacklist and a per-user/role menu permission system. The React app uses it to guard routes and build the sidebar, so access is controlled from the admin UI without code changes.
- Added AI features behind a swappable provider interface (OpenAI or Claude): financial-overview analysis, a daily-briefing summary, natural-language quick add that proposes tasks and expenses for the user to confirm, and receipt OCR with Google Cloud Vision.
- Delivered reporting and analytics: burn-rate, category and weekly breakdowns, month-over-month comparison, spending forecast and savings goals, with Recharts dashboards, PDF/Excel export and scheduled PDF email reports (Laravel scheduler and queues).
- Built a File Manager (folders, versioning and restore, previews, in-browser text editing) and a public read-only API with token auth and rate limiting that feeds a separate portfolio website.
- Structured the frontend as feature modules (API layer, React Query hooks, page components) with shared table, modal, drawer and chart components, responsive desktop and mobile navigation, and Zod-validated forms.
- Containerised the SPA with a multi-stage Docker build served by Nginx; wrote feature tests for auth, the expense flow, reports, permissions and the life-dashboard endpoints.

## Short version (2 lines, for a tight CV)

Built Life Dashboard, a full-stack finance and productivity platform (React 19 + TypeScript, Laravel 13 + MySQL) with JWT auth, role-based menu permissions, transactional ledger, AI-assisted insights (OpenAI/Claude, receipt OCR), scheduled PDF reports and a file manager.

## Profile / LinkedIn summary

Full-stack developer who designs, builds and ships end-to-end products. Life Dashboard, a React + Laravel platform for personal finance, productivity and portfolio management, shows my range: transactional financial logic, secure authentication and permissions, AI integrations, reporting, background jobs and containerised deployment.

## Notes before you paste

- The line counts and endpoint count are measured from the repositories as of 2026-12-20 (about 273 TS/TSX files, 16k lines in `app/`, 206 routes in `php artisan route:list`, including a few framework ones). Refresh them if you want exact figures.
- No usage numbers (users, uptime, performance gains) are claimed because none are recorded. Add real ones if you have them.
- "Solo project" assumes you wrote it alone; change that if not.
