# Life Dashboard MVP — Tasks & Habits, Document Vault, Daily Briefing

Status: implemented · Date: 2026-12-15

This documents the first slice of the "life dashboard" expansion (beyond
money tracking) discussed for this project. Of the 14+ ideas brainstormed
(meal planner, mood journal, vehicle manager, travel planner, relationship
reminders, Life Score, etc.), the three below were built because they were
flagged as the highest-value, lowest-cost starting point and they reuse
existing modules (Budgets, Bills, File Manager) instead of duplicating them.
The rest were **not** built — see "Not included" below.

## 1. Tasks & Habits

A single page (`/tasks-habits`) combining a plain to-do list with daily
habit-streak tracking.

**Tasks**
- Fields: title, notes, due date, priority (`low|medium|high`), status
  (`pending|done`).
- Create, edit, toggle done/undone, delete.
- No AI parsing of free text into scheduled tasks — this was in the original
  brainstorm but needs an LLM integration this codebase doesn't have yet;
  skipped for this slice.

**Habits**
- Fields: name, frequency (`daily|weekly`), active flag.
- One tap per day marks it done/undone for today.
- Streak = consecutive days completed, counted backwards from today (or
  from yesterday if today isn't logged yet, so the streak doesn't visually
  "break" until the day is over).

### Backend
- Tables: `tasks`, `habits`, `habit_logs` (migrations
  `2026_12_15_000000_create_tasks_table.php`,
  `2026_12_15_000001_create_habits_table.php`).
- Models: `App\Models\Task`, `App\Models\Habit`, `App\Models\HabitLog`.
- Controllers: `App\Http\Controllers\Api\TaskController`,
  `App\Http\Controllers\Api\HabitController`.
- Routes (all under `auth:api`):
  - `GET|POST /api/tasks`, `PUT|DELETE /api/tasks/{id}`,
    `POST /api/tasks/{id}/toggle`
  - `GET|POST /api/habits`, `PUT|DELETE /api/habits/{id}`,
    `POST /api/habits/{id}/log?completed=1|0`

### Frontend
- `src/features/tasks-habits/` — `TasksHabitsPage.tsx`, `hooks/useTasksHabits.ts`,
  `api/queries.ts`, `types/index.ts`.
- Route: `/tasks-habits`. Sidebar: "Life" group → "Tasks & Habits".

## 2. Document Vault

A page (`/document-vault`) for tracking documents that expire: passport,
NID, driving license, visa, insurance, warranties, or anything else, with a
visible countdown so nothing lapses unnoticed.

- Fields: name, type, document number, issued date, expiry date, notes, and
  an optional link to a file already uploaded in **File Manager**
  (`file_manager_file_id`) — the vault does not duplicate file storage, it
  just references it.
- Status badge per document: **Expired** (red), **Expires in Nd** (amber,
  ≤30 days), **Valid** (green), or **No expiry**.
- No automated push/email reminder job was built — see "Not included".

### Backend
- Table: `vault_documents` (migration
  `2026_12_15_000002_create_vault_documents_table.php`), FK to
  `file_manager_files` (nullable, `nullOnDelete`).
- Model: `App\Models\VaultDocument`.
- Controller: `App\Http\Controllers\Api\VaultDocumentController`.
- Routes: `GET|POST /api/vault-documents`,
  `PUT|DELETE /api/vault-documents/{id}`.

### Frontend
- `src/features/document-vault/` — `DocumentVaultPage.tsx`,
  `hooks/useVaultDocuments.ts`, `api/queries.ts`, `types/index.ts`.
- Route: `/document-vault`. Sidebar: "Life" group → "Document Vault".

## 3. Daily Briefing

A read-only landing page (`/daily-briefing`) that pulls together what needs
attention **today**, across the modules above plus the existing Bills and
Budgets features:

- Tasks due today or overdue.
- Today's habits and whether each is done.
- Bills due within the next 7 days (reuses `App\Models\Bill`, unchanged).
- Documents expiring within the next 30 days.
- Budgets at risk — reuses `BudgetController::index()`'s existing
  `warning_level` calculation (`warning`/`exceeded`) rather than
  re-implementing spend-vs-budget math.

This is **not** an AI-generated narrative ("you overspent on dining out
because...") — that part of the original idea needs an LLM call this
codebase doesn't make yet. What's shown is structured data grouped by
section; skipped for this slice.

### Backend
- Controller: `App\Http\Controllers\Api\DailyBriefingController@index`
  (no new table — it aggregates existing/new tables live).
- Route: `GET /api/daily-briefing`.

### Frontend
- `src/features/daily-briefing/` — `DailyBriefingPage.tsx`,
  `hooks/useDailyBriefing.ts`, `api/queries.ts`, `types/index.ts`.
- Route: `/daily-briefing`. Sidebar: "Life" group → "Daily Briefing" (first
  item in the group — intended as the default landing view).

## Navigation & permissions

Sidebar entries live in `src/layouts/Sidebar.tsx` (new "Life" group).
Route guarding (`MenuRouteGuard`) checks a per-user `menu_items` row in the
backend, keyed by path — a page is invisible/blocked for a user until a
`menu_items` row exists for them with that `path`. The deploy migration
(`2026_12_15_000003_seed_life_dashboard_menu_items.php`) inserts
`/daily-briefing`, `/tasks-habits`, `/document-vault` for every **existing**
user at migration time. Any user created after that migration runs will
need these three menu items added manually via **Menu Items** (or by an
admin assigning them), the same as any other page in this app.

## Not included in this slice

Skipped deliberately to keep this change small and shippable; listed here
so they're easy to pick up later:

- Meal planner, mood/gratitude journal, home & warranty inventory, vehicle
  manager, utility bill anomaly tracker, relationship reminders, learning
  tracker, travel planner, Life Timeline, Life Score — none of these were
  built.
- AI/LLM features: natural-language task parsing, AI-written briefing
  narrative, AI-suggested habit timing. This codebase has no LLM call
  wired up for life-dashboard features (the existing `OpenAI` integration
  is scoped to Financial Intelligence only); adding one is a separate,
  larger piece of work.
- Push/email/Telegram reminders for expiring documents or bills due — the
  existing notification/report-delivery pipeline (`NotificationController`,
  `CronReportDeliverySetting`) was not hooked up to the new tables. Today,
  "reminder" means: open the Daily Briefing page and look.
- Role/permission UI changes — new pages use the same per-user `menu_items`
  mechanism as every other page; no new permission concept was added.
