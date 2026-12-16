# Release Notes — Life Dashboard MVP (Tasks & Habits, Document Vault, Daily Briefing)

**Release date:** 2026-12-15
**Frontend repo:** `life-dashboard` (React + Vite)
**Backend repo:** `expense-tracker` (Laravel)
**Database:** `expense_tracker` (MySQL, connection `mysql` in the backend's `.env`)

## Summary

Adds three new features on top of the existing expense-tracker platform:
**Tasks & Habits**, **Document Vault** (expiry alerts), and a **Daily
Briefing** view that aggregates tasks, habits, bills, expiring documents and
at-risk budgets into one screen. Full feature detail:
`docs/life-dashboard-mvp-features.md`.

No breaking changes to existing tables, models, routes or frontend pages.
This is purely additive.

## What's in this release

### Backend (`expense-tracker`)

New files:
- `database/migrations/2026_12_15_000000_create_tasks_table.php`
- `database/migrations/2026_12_15_000001_create_habits_table.php`
- `database/migrations/2026_12_15_000002_create_vault_documents_table.php`
- `database/migrations/2026_12_15_000003_seed_life_dashboard_menu_items.php`
- `app/Models/Task.php`, `app/Models/Habit.php`, `app/Models/HabitLog.php`,
  `app/Models/VaultDocument.php`
- `app/Http/Controllers/Api/TaskController.php`,
  `HabitController.php`, `VaultDocumentController.php`,
  `DailyBriefingController.php`

Changed files:
- `routes/api.php` — new routes under the existing `auth:api` group:
  `/tasks`, `/habits`, `/vault-documents`, `/daily-briefing`.

### Frontend (`life-dashboard`)

New feature folders: `src/features/tasks-habits/`,
`src/features/document-vault/`, `src/features/daily-briefing/`.

Changed files:
- `src/routes/index.tsx` — new routes `/tasks-habits`, `/document-vault`,
  `/daily-briefing`.
- `src/hooks/useMenuPermissions.ts` — added the three paths to
  `KNOWN_APP_PATHS`.
- `src/layouts/Sidebar.tsx` — new "Life" nav group with the three pages.

No new npm dependencies. No `.env` changes required on the frontend.

## Database migration

Database name: **`expense_tracker`** (MySQL). Four new migrations, all
additive (new tables / data rows only — nothing existing is altered or
dropped).

| Migration | Effect |
|---|---|
| `2026_12_15_000000_create_tasks_table` | Creates `tasks` |
| `2026_12_15_000001_create_habits_table` | Creates `habits`, `habit_logs` |
| `2026_12_15_000002_create_vault_documents_table` | Creates `vault_documents` (FK → `file_manager_files`, nullable) |
| `2026_12_15_000003_seed_life_dashboard_menu_items` | Inserts 3 `menu_items` rows per existing user, so the new pages show up in their sidebar without a manual admin step |

**⚠️ Known issue, pre-existing and unrelated to this release:** this
backend's migration table is out of sync with its schema — several older
migrations (e.g. `2026_09_27_000000_create_cron_report_delivery_settings_table`,
`2026_10_14_000000_create_budgets_table`, and others shown as `Pending` by
`php artisan migrate:status`) show as not-yet-run even though their tables
already exist, so a plain `php artisan migrate` fails on the first one it
reaches. **Do not** try to fix that drift as part of this release. Run only
this release's four migrations by path:

```bash
cd /path/to/expense-tracker
php artisan migrate --force \
  --path=database/migrations/2026_12_15_000000_create_tasks_table.php \
  --path=database/migrations/2026_12_15_000001_create_habits_table.php \
  --path=database/migrations/2026_12_15_000002_create_vault_documents_table.php \
  --path=database/migrations/2026_12_15_000003_seed_life_dashboard_menu_items.php
```

Verify:

```bash
php artisan migrate:status | grep 2026_12_15
# all four should show "Ran"
```

### Rollback

```bash
cd /path/to/expense-tracker
php artisan migrate:rollback --force \
  --path=database/migrations/2026_12_15_000000_create_tasks_table.php \
  --path=database/migrations/2026_12_15_000001_create_habits_table.php \
  --path=database/migrations/2026_12_15_000002_create_vault_documents_table.php \
  --path=database/migrations/2026_12_15_000003_seed_life_dashboard_menu_items.php
```

This drops `tasks`, `habits`, `habit_logs`, `vault_documents` and deletes the
seeded `menu_items` rows for the three new paths. It does not touch any
other table.

## Deployment steps

1. **Backend**
   - Pull the new backend code (models, controllers, routes, migrations).
   - Run the four migrations above against the `expense_tracker` database.
   - No config, `.env`, or queue/cron changes required.
   - No cache/config clearing needed beyond your normal deploy routine
     (`php artisan config:cache` / `route:cache` if you run those).

2. **Frontend**
   - Pull the new frontend code.
   - `npm install` (no new dependencies were added, but run it to be safe).
   - Build with the existing pipeline: `npm run build` (uses
     `env:uat:build` → `vite build` → `export:build`), or `npm run build:local`
     for a local build.
   - Deploy the build output as usual.

3. **Post-deploy check**
   - Log in as an existing user → confirm a new "Life" group appears in the
     sidebar with Daily Briefing, Tasks & Habits, Document Vault.
   - Any user created **after** the migration ran will not have the three
     new `menu_items` rows and won't see these pages until an admin assigns
     them via **Menu Items** (same as any other page in this app).

## Verification performed

- `php -l` on every new PHP file — no syntax errors.
- `php artisan migrate --force --path=...` run against the dev
  `expense_tracker` database — all four migrations applied cleanly.
- Each new controller (`TaskController`, `HabitController`,
  `VaultDocumentController`, `DailyBriefingController`) exercised directly
  via `php artisan tinker` against a real authenticated user and real rows:
  task creation/listing, habit streak calculation (2-day streak verified),
  document-expiry surfacing in the Daily Briefing, and budgets-at-risk
  pass-through — all returned the expected JSON. Test rows were then
  deleted.
- Frontend: `npx tsc --noEmit` — no new type errors (pre-existing unrelated
  errors in other features are untouched). `npx vite build` — production
  build succeeds.
- Not tested: an actual browser session (no valid login credentials were
  available in this environment to exercise the UI end-to-end — the seeded
  `test@example.com` user's password did not match). Please click through
  the three new pages once after deploying.

## Not included

See "Not included in this slice" in `docs/life-dashboard-mvp-features.md` —
notably, no AI/LLM-generated text (task parsing, briefing narrative), and no
push/email/Telegram reminder job for expiring documents or bills; the Daily
Briefing page is the reminder surface for now.
