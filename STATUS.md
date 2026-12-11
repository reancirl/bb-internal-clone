# Project Status — BuffaloBuilt Internal

**Last updated:** 2026-12-11 (Session 15, FEAT-019) · **Baseline commit:** `f6dafa0`

This file is the single source of truth for project state. Read it in full at the start of every
session. Verify its claims against the code before acting on them.

---

## What this system is

An internal job-management platform for a residential general contractor in Sheridan, Wyoming. It
replaces a set of spreadsheets with one system covering the whole job lifecycle:

Website lead → sales pipeline → converted project → takeoff estimate (dimensions × formulas ×
price book) → customer proposal PDF → contract plus change orders → budget (bid vs actual) fed by
awarded sub bids and purchase orders → scheduled jobs with crew and dependencies → field records
(daily logs, photos, tasks and punch list, customer selections) → time cards and reports.

Two roles: **admin** (office: estimating, sales, purchasing, budgets, scheduling, reports) and
**crew** (field: clock in/out, own jobs, daily logs, tasks, photos). A companion Expo mobile app
uses a token API for the crew subset. The marketing website posts leads through one scoped endpoint.

Full description: `AUDIT-2026-09.md` §1.

---

## Current architecture

- **Backend.** Laravel 12.61 monolith. Layers: routes → controllers (inline validation, hand-built
  array serialization) → Eloquent models (relationships, casts, status constants, small domain
  helpers) → `app/Support` for domain logic (`FormulaEvaluator`, `TakeoffCosting`, `ScheduleShifter`,
  `Notify`, `TakeoffTemplate`, two photo storage classes). No service layer, no policies, two
  FormRequests.
- **Frontend.** Inertia 2 renders React 19 + TypeScript pages. `resources/js/pages/` mirrors routes;
  `components/ui/` is shadcn; `components/buffalobuilt/` holds five shared components
  (`Pagination`, `useConfirm`, `FlashToaster`, `ClockInOutButton`, `ScheduleTimeline`);
  `components/leads/` is the only feature currently split into components; `types/` covers about
  half the features; `lib/` has `money.ts`, `formula.ts`, `utils.ts`.
- **State.** Inertia props are the server state; local `useState`/`useForm` for UI. No store (D-001).
  Shared props: `auth.user`, `flash` with a per-response id, a lazy `openTimeCard`.
- **Auth.** Session auth for web, `EnsureUserIsAdmin` middleware for admin routes, ownership checks
  on `DailyLog`, `ProjectTask`, and job crew membership. Sanctum bearer tokens for the API with two
  abilities: `mobile` and `leads:create`.
- **Database.** PostgreSQL in production and local; SQLite in memory for tests. Money in integer
  cents except the price book, which stores decimal dollars (D-003). 30 tables.
- **Infrastructure.** Queue, cache, and session on the database driver. Notifications are queued.
  An hourly scheduled command sends clock-out reminders. Pushing to `main` auto-deploys.

Details: `AUDIT-2026-09.md` §2 and §8.

---

## Current status

**Both Critical security tasks are closed** (SEC-001, SEC-002); **BUG-001** removed the last known
data-corruption path; **BUG-003 + TEST-002** fixed case-sensitive search and put PostgreSQL in CI, so
the suite now runs on the engine production actually uses. The backlog is High and below.

## Progress

| Total | 🔴 Pending | 🟡 In Progress | 🟢 Fixed | 🔵 Verified | ⚪ Deferred | ❌ Won't Fix |
|---|---|---|---|---|---|---|
| 67 | 43 | 0 | 2 | 20 | 2 | 0 |

By priority (not yet 🔵 Verified): **Critical 0** · **High 6** · **Medium 20** · **Low 21**

## Current task

None. **FEAT-019** (Dev Board task images, comments, card counts, side panel) and **UX-004** (CRM lead form in the same panel) are 🔵 Verified on
branch `feat/FEAT-019-dev-board-attachments`, which is stacked on the FEAT-018 branch, waiting for
merge (merge FEAT-018 first). The deploy must run `php artisan migrate --force` and
`npm run build`, and `public/storage` must link to `storage/app/public`. **FEAT-018** (Projects rebuild, phase 1: tabbed project page, Before/During/After photos with
cover and compare, Daily Logs tab, no more placeholder logs) is 🔵 Verified on branch
`feat/FEAT-018-project-photos-logs`, waiting for merge. Its deploy must run `npm run build` and
`php artisan migrate --force` (the migration deletes the placeholder gallery logs, so take a database
backup first). Phase 2 (proposals, sub bids, change orders, schedule and time cards on the project) is
not yet a task. **UX-003** (Projects back in the sidebar) is merged and was browser-checked during
FEAT-018. **FEAT-008** (admin Dev Board: To Do, In Progress, For Testing, Done, plus admin-added columns) is 🔵 Verified and
merged to `main` in `557cf75` (2026-12-11 correction: this said "waiting for merge"); its deploy
must run `npm run build` and `php artisan migrate`. **FEAT-006** (Qualified and Proposal Sent split into Our turn / Their turn /
Ghosted) and **FEAT-007** (assign a lead from its card) were merged in `762e0ae` and deployed on
2026-12-05. **FEAT-005** (custom pipeline columns, `37d8197`) went to `main` without a row;
it is recorded now. **FEAT-004** (in-app bug report widget relaying to Planora) is 🔵 Verified and merged to
`main`; after it deploys, set `PLANORA_API_URL` + `INTAKE_KEY` in the server `.env`. Planora's
auto-accept stays off, so reports wait under Feedback → Pending. **FEAT-003** (HubSpot lead intake) is 🔵 Verified and is on `main`. **FEAT-002** (Cornerstone lead funnel) is 🔵 Verified. **FEAT-001** (SMS lead alerts) sends through RingCentral. The maintainer asked to ship it on 2026-11-19.

## Next recommended tasks

1. **BUG-005** — every 403, 404, and expired session currently shows a raw Laravel error page inside
   Inertia's modal. Widest user-visible effect of anything left.
2. **BUG-002 · BUG-004** — independent, each roughly an hour.
3. **PERF-001** — now safe to rewrite the report query in SQL, since CI runs on PostgreSQL.
4. **TEST-001** then **REF-001** — the API must be tested before it is refactored.
5. **ARCH-001 · ARCH-002** — unblocked by BUG-001; fold the repeated numbering and status-machine
   patterns into traits while the shape is fresh.

---

## Task backlog

Status key: 🔴 Pending · 🟡 In Progress · 🟢 Fixed · 🔵 Verified · ⚪ Deferred · ❌ Won't Fix
`Ref` points at a section of `AUDIT-2026-09.md`. Priority is independent of ID number.

| ID | Priority | Area | Problem | Recommended fix | Depends on | Status | Ref |
|---|---|---|---|---|---|---|---|
| SEC-001 | Critical | Auth | `/register` is public; anyone can create a crew account with read access to pricing, projects, and partner data | Remove register routes, controller, and page (or gate behind an invite); update `RegistrationTest` | — | 🔵 Verified 2026-09-05 · `13c225a` · `./vendor/bin/phpunit` 261 pass | §11.1 |
| SEC-002 | Critical | API | `POST /api/login` and `POST /api/leads` unthrottled; Sanctum tokens never expire; tokens survive user deactivation | Add throttle middleware; set `sanctum.expiration`; delete tokens in `EmployeeController@destroy` | — | 🔵 Verified 2026-09-05 · `52a29bd` · `./vendor/bin/phpunit` 268 pass | §11.2–3 |
| SEC-003 | Medium | Settings | `ProfileController@destroy` force-deletes the account, even the last admin; time cards cascade away | Soft delete plus last-admin guard, or remove self-delete entirely | — | 🔴 Pending | §11.4 |
| SEC-004 | Low | Deploy | `SESSION_SECURE_COOKIE` unset in `.env.example`; `APP_DEBUG=true` in the example | Production env checklist; verify both on the server | — | 🔴 Pending | §11.5 |
| BUG-001 | High | Change orders | `max + 1` numbering races to a 500; `decide`/`revert` lack status guards so an approved CO can be re-decided; `decide` writes two rows with no transaction | `nextNumber` with `lockForUpdate` + `retry(3)`; guard on pending; wrap in `DB::transaction` | — | 🔵 Verified 2026-09-05 · `19100d2` · `./vendor/bin/phpunit` 275 pass | §3, §7 |
| BUG-002 | High | Projects | `destroy` blocks only on non-draft proposals; sent POs and awarded bid requests cascade away, freeing their document numbers for reuse | Extend the guard to non-draft POs and non-draft bid requests | — | 🔴 Pending | §3, §8 |
| BUG-003 | High | Search | `like` is case-sensitive on PostgreSQL, so directory and price-book search misses rows in production; SQLite tests hide it | `Builder::macro('whereLike')` using `LOWER()`; apply in all four controllers | — | 🔵 Verified 2026-09-05 · `19d88bc` · suite green on SQLite and PostgreSQL; fails 5/6 on PG without the fix | §8 |
| BUG-004 | High | Reports · Time · Calendar | Unvalidated `from`/`to`/`month` reach `Carbon::parse` and throw a 500 | Add `date` and regex validation in `ReportController`, `TimeCardController` (web + API), `JobController@calendar` | — | 🔴 Pending | §7 |
| BUG-005 | High | Errors | `withExceptions` is empty, so 403/404/419/500 render Laravel's HTML page inside Inertia's modal | Standard Inertia exception handler plus `pages/errors/error.tsx`; 419 redirects back with a flash | — | 🔴 Pending | §12 |
| BUG-006 | High | Inline saves | Budget money and notes, contract field, selection fields, quote rows, checklist and archive toggles call `router.put/patch` with no `onError`, so failures are silent | Shared `saveField` helper with an error toast; later absorbed by the `MoneyInput` in REF-004 | — | 🔴 Pending | §5 |
| BUG-007 | Medium | Tasks | `syncChecklist` deletes and recreates rows outside the transaction; item ids churn on every save so a stale page 404s | Upsert by id or position inside the task transaction | — | 🔴 Pending | §3 |
| BUG-008 | Low | UI | `lead-card` marks a follow-up due today as overdue; a literal `0` renders when `estimated_value_cents` is 0; keyless fragment in the PO table | One `isOverdueDate` helper; `!== null` check; `<Fragment key>` | — | 🔴 Pending | §3 |
| BUG-009 | Low | Bids | `storeResponse` checks then creates; a concurrent duplicate invite hits the unique index and 500s instead of flashing | Catch `UniqueConstraintViolationException` and flash the friendly message | — | 🔴 Pending | §3 |
| BUG-010 | Low | Purchase orders | `itemRows` uses `abort(422)`, which the form cannot render as a field error | `ValidationException::withMessages(['items' => ...])` | — | 🔴 Pending | §3 |
| PERF-001 | High | Reports | `timeSummaryRows` loads every card in range into PHP and aggregates in a Collection; `range=all` reads the whole table | SQL `GROUP BY user_id` with the duration computed in SQL | TEST-002 recommended first | 🔴 Pending | §7, §9 |
| PERF-002 | Medium | CRM | `pipeline` and `analytics` ship every lead with every column; analytics math runs in the browser | Bound by status and age with a "show archived" toggle; move aggregates server-side | — | 🔴 Pending | §6 |
| PERF-003 | Medium | Calendar | `jobOptions` returns every non-canceled job in the system for the predecessor picker | Scope options to the selected project via a partial reload or an endpoint | — | 🔴 Pending | §6 |
| PERF-004 | Medium | Directories | Search input fires a server request on every keystroke on three pages | Debounced `SearchInput` component (300 ms) | — | 🔴 Pending | §9 |
| PERF-005 | Low | Projects | `show` ships the entire price book as props on every project view | Load the option list lazily when the line dialog opens | — | 🔴 Pending | §6 |
| PERF-006 | Low | Operations | Queue and scheduler failures are invisible; emails depend on both. *2026-09-05: SEC-002 also needs `sanctum:prune-expired` scheduled, or expired token rows accumulate forever.* | Failed-job alerting, a scheduler health check, and `Schedule::command('sanctum:prune-expired --hours=24')->daily()` | — | 🔴 Pending | §12 |
| DB-001 | Medium | Schema | Roughly 22 foreign-key columns are unindexed; PostgreSQL does not auto-index them | One migration adding the indexes listed in the audit | — | 🔴 Pending | §8 |
| TEST-001 | High | API | Zero tests for `/api` routes except leads; the mobile app depends on hand-copied controllers | Feature tests for login, user, logout, time card, price book, directories, admin | — | 🔴 Pending | §15 |
| TEST-002 | High | CI | Tests run on SQLite while production is PostgreSQL, hiding locking, unique-with-null, and LIKE differences | Add a Postgres service to `tests.yml` and run the suite on both | — | 🔵 Verified 2026-09-05 · `19d88bc` · `postgres:17` service, suite runs twice | §15 |
| TEST-003 | Medium | Change orders | No test that a non-pending CO rejects a second decision, or that numbering survives concurrency | Add tests alongside BUG-001 | BUG-001 | 🔵 Verified 2026-09-05 · `19100d2` · 7 cases in `ChangeOrderTest` | §15 |
| TEST-004 | Medium | Frontend | No JS tests; `lib/formula.ts` must stay in lockstep with the PHP evaluator | Vitest with shared golden cases for the formula parser and money helpers | REF-003 | 🔴 Pending | §15 |
| TEST-005 | Low | E2E | No smoke test of the estimate → proposal → PDF path | Playwright smoke suite | BUG-005 | 🔴 Pending | §15 |
| REF-001 | Medium | Web + API | Trade partner, vendor, price book, time card, and rate controllers are duplicated between web and API | Shared FormRequests, transformers, and a `TimeCardService` used by both | TEST-001 | 🔴 Pending | §13 |
| REF-002 | Medium | Photos | `DailyLogPhotoStorage` and `TaskPhotoStorage` are near-identical; two copies of `stream()` | One `PhotoProcessor` and a shared streamer; consider queuing the web rendition | — | 🔴 Pending | §13 |
| REF-003 | Medium | Frontend lib | `formatMoney`, `centsToInput`, `inputToCents`, `formatDate`, `FieldError`, and `Paginated` are re-declared per page; two `formatMoney` functions take different units | Consolidate into `lib/money.ts` and a new `lib/dates.ts`; use `InputError`; delete the local copies | — | 🔴 Pending | §13 |
| REF-004 | Medium | Shared UI | `PageHeader`, `DataTable`, `StatCard`, `StatusBadge`, `MoneyInput`, `FilterPills`, `PhotoLightbox`, `PhotoUploadButton`, and a create/edit dialog hook are re-implemented 3 to 25 times | Build them in `components/buffalobuilt/`; adopt page by page | REF-003 | 🔴 Pending | §4 |
| REF-005 | Medium | `projects/show.tsx` | 670 lines holding the project form, dimensions, takeoff table, line dialog with formula builder, and estimate card | Split into `components/projects/*` | REF-004 | 🔴 Pending | §3 |
| REF-006 | Medium | `projects/budget.tsx` | 728 lines with five inner components and four local helpers | Split into `components/budget/*`; adopt shared helpers | REF-004 | 🔴 Pending | §3 |
| REF-007 | Medium | `projects/selections.tsx` | 731 lines with seven inner components; overdue computed client-side | Split into `components/selections/*`; send `overdue` from the server | REF-004 | 🔴 Pending | §3 |
| REF-008 | Medium | `daily-logs/index.tsx` | 647 lines; bespoke pagination using `dangerouslySetInnerHTML`; redeclares `Paginated` | Use the shared `Pagination` (add `per_page` support server-side); extract the form modal and lightbox | REF-004 | 🔴 Pending | §3 |
| REF-009 | Low | `projects/tasks.tsx` | 623 lines, page plus dialogs plus rows | Split into `components/tasks/*` | REF-004 | 🔴 Pending | §3 |
| REF-010 | Low | `calendar/index.tsx` | 565 lines with two dialogs and the month grid | Split into `components/calendar/*` | REF-004 | 🔴 Pending | §3 |
| REF-011 | Low | Four admin pages | `admin/bids/show.tsx` (534), `purchase-orders.tsx` (519), `admin/leads/index.tsx` (502), `decision-catalog.tsx` (478) | Split as each is next touched | REF-004 | 🔴 Pending | §3 |
| REF-012 | Low | Conventions | Five `window.confirm` calls; 42 hard-coded URLs against 81 `route()` calls | Replace with `useConfirm` and `route()` | — | 🔴 Pending | §10 |
| REF-013 | Medium | Projects | `store` creates the project and 13 takeoff lines with no transaction; template seeding is duplicated in three places | `Project::seedStandardTakeoff()` inside `DB::transaction`, shared by store, convert, and the seeder | — | 🔴 Pending | §3 |
| ARCH-001 | Low | Models | Status machines and yearly numbering are copy-pasted across `ProjectProposal`, `PurchaseOrder`, and `BidRequest` | `HasStatusTransitions` and `HasYearlySequence` traits; PHP backed enums for statuses | BUG-001 | 🔴 Pending | §13 |
| ARCH-002 | Low | Budget | The "write a committed cost line" flow is duplicated in CO approval and bid award | A `BudgetLineWriter` service used by both | BUG-001 | 🔴 Pending | §13 |
| ARCH-003 | Low | Projects | Deleting a project hard-cascades POs, bids, COs, logs, photos, tasks, selections, budget, and jobs | Soft delete or an archived status for projects | BUG-002 | 🔴 Pending | §8 |
| ARCH-004 | Low | Time cards | No project link, so labor actuals cannot flow into the budget the way sub bids and POs do | Optional `project_id` on time cards — needs a product decision first | — | ⚪ Deferred | §8 |
| ARCH-005 | Low | API | No `/api/v1` prefix; payload changes would break shipped mobile clients | Version the API before wide mobile rollout | REF-001 | ⚪ Deferred | §18 |
| DX-001 | Low | Hygiene | Dead starter files (`app-header`, `nav-main`, `nav-footer`, `coming-soon`, `auth-card-layout`, `appearance-dropdown`, four unused `ui/*`, `tests/Pest.php`, `ExampleTest`); three unused Radix packages; build tooling under `dependencies`; a BOM in `admin/proposals/show.tsx`; the unused `quote` shared prop. *2026-09-05: `welcome.tsx` already removed by SEC-001, which deleted the last `route('register')` caller.* | Delete, prune, move to `devDependencies`, strip the BOM | — | 🔴 Pending | §10, §14 |
| DX-002 | Low | CI | `lint.yml` runs `prettier --write` and `pint` (both rewrite) and never fails, so drift is never caught; 13 files use 2-space indentation against a 4-space config | Switch to `prettier --check` and `pint --test`; one-time format commit | — | 🔴 Pending | §3 |
| UX-001 | Medium | Dashboard | The post-login landing page is still the starter placeholder pattern | A real dashboard (today's jobs, open time card, overdue follow-ups, budget alerts) or a role-based redirect | — | 🔴 Pending | §3 |
| SEC-005 | Low | Deploy | `SANCTUM_EXPIRATION_MINUTES` is unset in production, so tokens use the 30-day default from SEC-002. Existing tokens issued before that change are older than the window and stop working on deploy — the mobile app must log in again. | Confirm the default suits the business, set the env var if not, and warn mobile users before the deploy | SEC-002 | 🔴 Pending | — |
| UX-002 | Low | Auth | Login page and the shared auth layout were the starter pattern; `logo.png` is a 17716×9644 / 0.96 MB master rendered directly, so the page stalls on a 171 MP decode; Tailwind 4 leaves every `button` at `cursor: default` | Redesign login and the auth layout; generate sized logo derivatives; restore pointer cursors app-wide; `display=swap` on the webfont | — | 🔵 Verified 2026-09-05 · `397fbd0` · `./vendor/bin/phpunit` 261 pass · `npm run build` · manual visual pass on `/login` by the maintainer | — |
| PERF-007 | Medium | Assets | `public/img/logo.png` is still the 0.96 MB / 171 MP master in the repo; only the auth pages use the new derivatives | Point the remaining `AppLogoIcon` callers at the derivatives and drop or archive the master | UX-002 | 🔴 Pending | — |
| BUG-011 | Low | Leads | `convert.tsx:228` reads `errors.contract_price_cents`, which is not a key of `ConvertForm`; the field's validation error never renders | Use `contract_price`, the actual form key | — | 🔴 Pending | — |
| DX-003 | Low | Tests | Inertia's test helper looks for pages in `resources/js/Pages` by default; this repo uses `resources/js/pages`, so 17 `assertInertia` tests pass on Windows/macOS (case-insensitive) and fail on Linux | Publish `config/inertia.php` pointing both `page_paths` at `js/pages` | — | 🔵 Verified 2026-11-09 · `./vendor/bin/phpunit` 281 pass on Linux (264 before) | — |
| FEAT-001 | Medium | Notifications | Admins only hear about new leads by email; the maintainer wants a text message on their phone for every lead | `users.phone` + `users.sms_notifications` (off by default); `SmsChannel` on `LeadReceived`; `SmsSender` with `log` (default) and `ringcentral` drivers chosen by `SMS_DRIVER`; profile fields and a throttled "Send test text" button. *2026-11-19: textbee replaced by RingCentral (D-007).* | — | 🟢 Fixed 2026-11-09 · provider swapped 2026-11-19 · `82bbf26` · maintainer asked to ship 2026-11-19 | — |
| FEAT-002 | Medium | Leads | Spec-home sales need their own board so those leads can be moved off the main pipeline | `leads.funnel` (`general` default, `cornerstone`); same stages; pipeline, analytics, and both dashboards filter by funnel; move keeps the stage. Column drop target follows the pointer, including the column title | — | 🔵 Verified 2026-11-12 · `a13d36c` · `./vendor/bin/phpunit` 298 pass · browser pass on `/admin/leads` | — |
| FEAT-003 | Medium | Leads | Google Ads and Meta leads are created in HubSpot, and this CRM needs them on the sales board. *2026-11-16: Make was dropped; HubSpot posts the contact-created event itself.* | `POST /api/webhooks/hubspot` verifies the v3 signature, reads the contact, stores `google_ads`, `meta_ads`, or `hubspot`. The HubSpot contact id is the idempotency key | — | 🔵 Verified 2026-11-16 · on `main` · `./vendor/bin/phpunit` 303 pass on the feature branch | — |
| FEAT-004 | Medium | Feedback | Staff have no way to report a bug from inside the app; SS LawnOps already files reports with Planora from a floating widget | Port the LawnOps widget: floating flag button on every page (login included) → `POST /api/bug-report` → `PlanoraFeedbackRelay` forwards JSON or multipart (≤5 screenshots, 5 MB each) to `PLANORA_API_URL/api/v1/intake/INTAKE_KEY/feedback`; Planora's status and errors pass through; `throttle:api-bug-report` 10 per 10 min per IP. Relay only (D-008) | — | 🔵 Verified 2026-11-26 · browser pass: a report sent from the local widget arrived in Planora's Feedback queue (Pending) · `./vendor/bin/phpunit` 301 pass (10 in `BugReportRelayTest`) · `npm run lint` and `vite build` clean · 2026-11-26 intake key set in local `.env`; a title-less report through local `/api/bug-report` came back as Planora's 422 (a bad key gives 404), so the live path works without creating a card · server `.env` still to be set after deploy | — |
| BUG-012 | Low | Dashboard | `dashboard.tsx:403-404` reads `lead.submitted_at`, which the `Lead` TS type does not declare, so `tsc --noEmit` fails (the model and props do carry it) | Add `submitted_at: string \| null` to the `Lead` type | — | 🔵 Verified 2026-12-05 · fixed with FEAT-006, which reads the field · `npx tsc --noEmit` reports only BUG-011 | — |
| FEAT-005 | Medium | Leads | The pipeline's seven stages were fixed in code; the sales team wants to shape its own columns. *2026-12-05: shipped in `37d8197` on 2026-12-01 without a row; recorded retroactively.* | `lead_stages` per funnel, seeded from `Lead::STATUSES` (`legacy_key`), each with a label, color, and Open/Won/Lost reporting status; add, rename, recolor, reorder, archive (leads move to a chosen column, with an activity), and restore; one intake column per funnel; website and HubSpot intake land in it; all writes take `LeadStage::lockConfiguration()` | — | 🟢 Fixed 2026-12-01 · `37d8197` · 4 cases in `LeadPipelineTest` · `./vendor/bin/phpunit` 323 pass on 2026-12-05 · no browser pass recorded | — |
| FEAT-006 | Medium | Leads | Qualified and Proposal Sent mix leads that are waiting on us with leads waiting on the client, and nothing shows how long a lead has gone without contact | `leads.turn` (`ours` default, `theirs`, `ghosted`), `leads.last_contacted_at`, `lead_stages.tracks_turns` (on for Qualified and Proposal Sent, switchable per column). A tracked column shows Our turn in collapsible boxes by time since contact (Today, 1–7 days, Over 1–8 weeks), Their turn, and a collapsible Ghosted section | FEAT-005 | 🔵 Verified 2026-12-05 · `feat/FEAT-006-lead-turns-and-assign` · `./vendor/bin/phpunit` 323 pass (4 new cases) · local PostgreSQL migration applied · browser pass on `/admin/leads` | — |
| FEAT-007 | Medium | Leads | Assigning a lead means opening the edit form | The assignee line on each card is a dropdown (Unassigned + every user); the change applies at once, rolls back on error, and logs an activity | — | 🔵 Verified 2026-12-05 · same branch as FEAT-006 · `test_lead_can_be_assigned_and_unassigned_from_the_board` · browser pass on `/admin/leads` | — |
| FEAT-008 | Medium | Dev board | The team has no board for development work; it asked for a kanban with To Do, In Progress, For Testing, and Done. *2026-12-09: scope widened before merge: admins can add columns too, then reorder and recolor them like the CRM pipeline; a dragged column moves like a dragged card (lifted, tilted copy follows the pointer, the original fades, the target column is outlined) and lands in its new place the moment it is dropped, with no snap-back; the "Columns reordered." toast shows at drop time instead of after the server answers.* | `dev_board_columns` (label, color, position, `marks_done`; seeded To Do, In Progress, For Testing, Done with the colors they had) and `dev_tasks` (title, description, column, priority, assignee, creator, due date, `completed_at`); an admin-only `/admin/dev-board` page in the sidebar: drag between columns, create/edit/delete tasks in a dialog, assign from the card, search and assignee filter. Columns: add at a chosen position, rename, recolor from the CRM palette (moved to `lib/column-colors.ts`), reorder by the grip handle or Move left / Move right, delete when empty (one always remains). Entering a `marks_done` column stamps `completed_at`; leaving it clears it | — | 🔵 Verified 2026-12-09 · `feat/FEAT-008-dev-board` · `./vendor/bin/phpunit` 338 pass (15 in `DevBoardTest`) · browser pass on `/admin/dev-board` (tasks; add / rename / delete a column; recolor; reorder by menu and by drag) and the CRM color dialog | — |
| FEAT-009 | Low | Leads | On the CRM pipeline a dragged column slid its neighbours aside, unlike a dragged lead card; the maintainer asked for the same animation as the cards | Columns use `useDraggable` + `useDroppable` instead of `useSortable`: the column fades (as a dragged lead does), a `ColumnPreview` copy follows the pointer in the `DragOverlay`, and the column under the pointer gets the drop outline. Won/Lost/colored tints moved into `columnSurface()` so the column and its preview match. *2026-12-09: a dropped column snapped back to its old place and jumped once the server answered; the new order now shows at once (`pendingOrder`, rolled back on error) and the column copy has no drop animation. Later the same day: the "Columns reordered." toast moved from a server flash to the client so it shows at drop time.* | FEAT-005 | 🔵 Verified 2026-12-09 · `feat/FEAT-008-dev-board` · `./vendor/bin/phpunit` 338 pass · browser pass on `/admin/leads`: lead drag unchanged, column drag outlined the column under the pointer and saved the new order; with the reorder request held 2 s, the new order was on screen 50 ms after the drop (local order restored afterwards); with the same 2 s hold, one toast showed 50 ms after the drop and none was added after the response | — |
| UX-003 | Low | Navigation | Projects had been hidden from the sidebar (commented out with other modules), so reaching `/projects` meant typing the URL | Restore the Projects item in the Operations group, visible to both roles (everyone may view projects; only admins see "New project") | — | 🔵 Verified 2026-12-10 · `dev-kev`, merged in `464a156` · `./vendor/bin/phpunit` 338 pass · `eslint` + `prettier --check` clean on `app-sidebar.tsx` · browser 2026-12-10 (FEAT-018 check): Projects shows in the sidebar for admin and crew | — |
| FEAT-018 | Medium | Projects | The project page was an estimating sheet with a row of buttons to loosely linked pages. Photos had no before/after meaning, daily logs lived in a separate global feed, and the Photos upload invented "Photos added from the project gallery." logs to hold its pictures. The maintainer asked for a project page built around before/after photos with daily logs on the project (phase 1 of the Projects rebuild) | Tabbed project page: **Overview** (new `projects/show`: before/after pair, details, latest log, open tasks; Edit details and Delete moved here), **Photos**, **Daily Logs** (`projects/{id}/daily-logs`), **Tasks**, **Estimate** (the old page, unchanged, at `projects/{id}/estimate`; new projects land there), **Budget** and **POs** (admin only, as their routes), **Selections**. `daily_log_photos` extended in place: `project_id`, `stage` (before/during/after), `taken_on`, `uploaded_by_user_id`, `caption`; `daily_log_id` now nullable. `projects.cover_photo_id`. Photos tab uploads with a stage and creates no log; stage sections, re-tag and caption (uploader or admin), Set as cover (admin), side-by-side Before/After compare. The migration backfills from each photo's log, moves photos off the placeholder logs and deletes those logs (only when nothing else was filled in). The projects list is a card grid with the cover (else newest After, else newest photo), status, last log date and photo count. Log form, log card and photo viewer extracted to `components/daily-logs/`; date helpers in `lib/dates.ts`. See D-012 | — | 🔵 Verified 2026-12-10 · `feat/FEAT-018-project-photos-logs` · `./vendor/bin/phpunit` 354 pass (15 in `ProjectPhotoGalleryTest`, 8 in `ProjectOverviewTest`) · migrate, rollback, migrate on local PostgreSQL kept all 8 photos · browser pass as admin (list, Overview, upload as Before, re-tag, caption, cover, compare, add a log, every tab) and crew (no Budget/POs tabs, no re-tag/cover/delete on others' photos) | — |
| BUG-018 | Low | Purchase orders | Each PO row in `purchase-orders.tsx:292` is wrapped in a fragment with no key (the key sits on the inner `<tr>`), so React logs "Each child in a list should have a unique key" on every visit. Found during the FEAT-018 browser check | Replace `<>` with `<Fragment key={po.id}>` | — | 🔴 Pending | — |
| FEAT-019 | Medium | Dev board | Dev tasks hold only text: no screenshots, no discussion, and the centered dialog is cramped for either. The maintainer asked for task images, task comments, counts on the cards, and a side panel | `dev_task_comments` (task, author, nullable body) and `dev_task_images` (task, nullable comment id, uploader, path, name, size); files kept as uploaded on the `public` disk under `dev-task-images/{task}` (D-013). **Images:** "Add image" (several at once) or paste a screenshot anywhere in the panel; a clipboard that also holds plain text pastes as text. A new task previews them and uploads them with the task; an existing task uploads each batch at once. Clicking a thumbnail (saved, pending or on a comment) opens it full size in a viewer on the same page, with previous/next and the arrow keys; closing it leaves the panel open. *2026-12-11: changed from opening in a new tab, at the maintainer's request. Later the same day: images showed broken locally because their URL came from `APP_URL` (`http://localhost`) while the app ran on `127.0.0.1:8000`; `DevTaskImage::url` is now root-relative (`/storage/...`). Found before merge, so no new ID.* × asks first (pending previews are removed without asking). JPG/PNG/GIF/WebP, 10 MB each, 10 per upload, 25 MB per batch, checked in the browser and in `DevTaskImageStorage::rules()`. **Comments:** "Comments (n)", box on top, newest first, author and time; text, images or both, never blank; own "Image" button; a paste in the box goes to the comment; Ctrl+Enter posts; only the author deletes. Deleting an image, a comment or a task removes the files (after commit). **Board:** cards show image and comment counts (hidden at zero); the task form is a right-hand `Sheet` (36rem, full width on phones) with a scrolling body and pinned footer; presses in a dropdown never close it. Nested routes use scoped bindings (another task's image or comment, or a comment's image on the task route, is a 404) | FEAT-008 | 🔵 Verified 2026-12-11 · `feat/FEAT-019-dev-board-attachments` · `./vendor/bin/phpunit` 381 pass (27 in `DevTaskAttachmentsTest`, 15 in `DevBoardTest`) · `eslint` + `prettier --check` clean on the Dev Board files · `vite build` ok · Playwright pass on local PostgreSQL, 35 checks (panel width and pinned footer on desktop and phone, Select picks keep it open, pick/paste/text-paste, browser-side limits, upload, remove, comments, Ctrl+Enter, comment paste, counts, delete; no console errors) · viewer: Playwright, 12 checks (opens from pending, saved and comment thumbnails; no new tab or navigation; arrows and Next; Escape and outside click close only the viewer) | — |
| UX-004 | Low | Leads | On the CRM pipeline, a lead card and "New Lead" open a centered dialog that scrolls as a whole, so Save scrolls out of view; the maintainer asked for the Dev Board's right-hand panel there too | Shared `components/buffalobuilt/side-panel.tsx` (`SidePanel`: right-hand `Sheet`, 36rem, full width on phones, scrolling body, pinned footer, presses in dropdowns and toasts never close it), used by the Dev Board task form and by `LeadFormModal`. Lead fields, validation, Full details link and the inline delete confirmation are unchanged | FEAT-019 | 🔵 Verified 2026-12-11 · `feat/FEAT-019-dev-board-attachments` · front end only; `eslint` clean on the changed files (the 2 `no-explicit-any` errors in the untouched `leads/index.tsx` are older), `tsc` only BUG-011 · Playwright, 23 checks: new and edit lead panels (width and pinned footer on desktop and phone; Priority, Source and Assigned To picks keep it open; create, edit, inline delete) and a Dev Board panel regression pass; no console errors | — |

---

## Task details

Only tasks needing more than their table row get a block here. Add one when you start a task.
Blocks for tasks that have been 🔵 Verified for more than two sessions collapse to a single line
pointing at the commit, so this section stays readable.

### SEC-001 — Remove public registration · 🔵 Verified

Done in `13c225a`. Removed the two register routes, `RegisteredUserController`, and
`pages/auth/register.tsx`; also deleted the unrouted `pages/welcome.tsx`, the only other caller of
`route('register')`. `RegistrationTest` now asserts both routes 404, no user is created, and the
admin creation path still works. The login page already said "Contact your administrator", so no UI
change was needed. Suite: 261 pass, 1452 assertions.

### UX-002 — Login page redesign · 🔵 Verified

Verified 2026-09-05 by the maintainer's manual visual pass on `/login` (logo size, pointer cursors,
font swap, narrow-width and dark-mode layout). Follow-up PERF-007 covers the remaining callers still
pointing at the full-size master image.


**Files.** `resources/js/pages/auth/login.tsx`, `resources/js/layouts/auth/auth-split-layout.tsx`,
`resources/js/components/app-logo-icon.tsx`, `resources/css/app.css`, `resources/views/app.blade.php`,
`resources/js/pages/auth/reset-password.tsx`, and five new files under `public/img/`.

**Perceived load time.** `public/img/logo.png` is 17716×9644 (171 MP, 0.96 MB) and was rendered
directly into a slot a few dozen pixels tall, twice per page — about 680 MB of decode before first
paint. Pillow refuses to open it by default as a decompression bomb. Added derivatives at 360/720/1080
plus a navy recolor for light backgrounds (`logo-dark-*`); `AppLogoIcon` now serves them through
`srcSet`/`sizes` with explicit `width`/`height` so the layout does not shift. 1,004,603 → 26,041 bytes
at the size the header actually uses. The webfont also had no `display=swap`, so text stayed invisible
until a third-party round trip finished.

**Cursors.** Tailwind 4 resets `button` to `cursor: default`, and no `ui/` primitive set
`cursor-pointer`, so nothing in the app showed a pointer. One rule in the base layer now covers
buttons, `[role=button|checkbox|radio|switch|tab]`, `label[for]`, `summary` and `select`, excluding
disabled controls. This is app-wide, not login-only.

**Types.** `useForm` requires `Record<string, FormDataConvertible>`; a TS `interface` has no index
signature and fails that constraint. `LoginForm` and `ResetPasswordForm` were the only two form types
declared as `interface` — every other page already uses `type` — so both were converted. That clears
two of the three long-standing `tsc` errors; the third is BUG-006.

**Design.** Desktop keeps the split: the mark centred and large (322→480 px by breakpoint) on the navy
panel over a masked grid and a radial key light. Below `lg` the panel is dropped entirely and the navy
mark sits on the page background — no band, no card, no texture. Form fields are 44 px with a 3 px
focus ring, `aria-invalid` drives the error border, and inputs are 16 px on mobile so iOS Safari does
not zoom the page on focus.

**Verification.** `./vendor/bin/phpunit` — 261 pass, 1452 assertions. `npm run build` succeeds and the
bundle contains the new copy and the cursor rule. `eslint` and `prettier --check` clean on the changed
files. `tsc` reports only BUG-006. `vendor/bin/pint --test` fails on 9 files, all of them pre-existing
on `main` and unrelated to this branch (DX-002).

**Still open.** No browser automation exists in this repo, so the visual result was verified from the
built bundle and computed layout values, not by eye. A manual pass in light and dark at phone, tablet
and desktop widths is needed before this moves to 🔵 Verified.

### FEAT-001 — SMS alerts for new leads · 🟢 Fixed

Requested 2026-11-09: when this app receives a lead, text the maintainer's phone. Testing happens on a
Philippine (+63) number. Twilio's signup rejected that number, so the first provider was textbee.dev.
*2026-11-19: textbee is removed. RingCentral is the provider (D-007).*

**Shape.** `App\Support\Sms\SmsSender` is the one interface, bound in `AppServiceProvider` from
`SMS_DRIVER`: `log` (default, writes `[sms] <to>: <text>` to the log) or `ringcentral`. An unknown value
throws instead of silently not sending. `App\Notifications\Channels\SmsChannel` is a normal Laravel
channel; `LeadReceived` lists it and defines `toSms()`. Another provider is one new `SmsSender` class
and one `match` arm.

**Preferences stay in `Notify`.** Recipients are admins with email on *or* texts on with a number.
Each notification's `via()` now asks `Notify::channels()` which of its channels the user accepts.
That had to apply to the four email-only notifications too, or an admin with email off and texts on
would start getting emails again; a test pins this.

**Message.** `New lead: <name>, <location>. <phone> <link>`. The link uses `APP_URL`, so the dev
server's `.env` must have the right one.

**RingCentral.** `RingCentralSmsSender` exchanges `RINGCENTRAL_JWT` for an access token at
`POST {RINGCENTRAL_SERVER_URL}/restapi/oauth/token` (HTTP Basic with the client id and secret,
`grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer`) and caches that token until a minute before
it expires. The text goes to `POST {RINGCENTRAL_SERVER_URL}/restapi/v1.0/account/~/extension/~/sms`
as `{from: {phoneNumber}, to: [{phoneNumber}], text}`. `RINGCENTRAL_FROM` must be an E.164 number on
the JWT user's extension with the SmsSender feature. Missing credentials throw, and a non-2xx response
throws so the queued job is retried. A real send to the +63 phone is still unconfirmed: RingCentral
SMS usually originates from a US or Canadian number, and that account has to be allowed to deliver there.

**Verification so far.** 13 cases in `SmsNotificationTest`; breaking `LeadReceived::via` or
`JobAssigned::via` makes them fail. Full suite 299 pass on SQLite (`./vendor/bin/phpunit`, 2026-11-19).
The earlier browser pass on `/settings/profile` still applies; the profile page did not change.
A real RingCentral send has not been made: the local `.env` is back on `SMS_DRIVER=log` until the
client id, secret, JWT, and from-number are filled in.

### FEAT-006 + FEAT-007 — Turn split and quick assign on the pipeline · 🔵 Verified

Requested by the client on 2026-12-05: split Qualified and Proposal Sent into "their turn" and "our
turn", with boxes under Our turn for days up to 7 and weeks 1–8 since contact, a hideable Ghosted
section in each, and a button to assign a lead to someone.

**Turn.** Set by hand from a "Our turn ▾" picker on cards in tracked columns (D-009). New leads start
as Our turn. Moving a lead to another column keeps its turn. Each change logs an activity.

**Last contact.** `leads.last_contacted_at` moves forward, never back, when (a) a call, email, meeting,
or text is logged that is not only scheduled ahead, or (b) the turn is handed to either side. Marking
a lead Ghosted is not contact. A lead with no contact counts from `submitted_at`, then `created_at`.
The migration backfills from existing activities.

**Boxes.** `components/leads/turn-sections.tsx`: Today, 1–7 days, then "Over N weeks" where week N is
days 7N+1 to 7N+7; Over 8 weeks also holds everything older. Only boxes with leads render, oldest
contact first. Boxes start collapsed, Our turn and Their turn start open, and Ghosted starts collapsed
and is hidden when empty. Open/closed state is kept per column in `localStorage`. An active search or
filter opens every section, so matches are never hidden. "Split by turn" in the column menu switches
any column on or off; tracked columns are a little wider.

**Assign.** The card's assignee line is a dropdown listing Unassigned and every user (the same list as
the edit form). Updates go through `LeadController@update`, which now flashes "Assigned to X." or
"Marked as their turn." when the stage did not change.

**Verification.** `./vendor/bin/phpunit` 323 pass, 1932 assertions; four new cases in
`LeadPipelineTest`. `vendor/bin/pint --test` clean on the changed PHP. `npx tsc --noEmit` reports only
BUG-011. Headless Chromium on the local dev server: a bucket opened, Dale moved to Their turn, Angela
was assigned, ghosted (and Ghosted appeared collapsed), then moved back to Our turn and landed in
Today. No console errors. The three edited TSX files were already 2-space against the 4-space Prettier
config (DX-002) and were not reformatted; the two `any` ESLint errors in `admin/leads/index.tsx` were
already on `main`.

### FEAT-004 — In-app bug report widget (Planora) · 🔵 Verified

Requested 2026-11-26: bring the SS LawnOps bug report flow (`81720ac` in that repo) into this app.

**Flow.** `components/feedback/feedback-widget.tsx` is mounted once in `app.tsx`, beside the toaster,
so it shows on every page including login. It validates in the browser (`lib/feedback.ts`, copied
unchanged from LawnOps), appends `Page: <path>` to the description, and posts JSON, or multipart when
there are screenshots, to `route('api.bug-report.store')`. `Api\BugReportRelayController` rejects
other content types (415) and oversize bodies (422 on `screenshots`; `bootstrap/app.php` maps
`PostTooLargeException` to the same error), then `App\Support\PlanoraFeedbackRelay` forwards the
request. Planora's status and body come back unchanged so field errors land on the right input.
No intake configured → 503 "not configured"; Planora unreachable → 502.

**Differences from LawnOps.** No browser-direct mode (`VITE_PLANORA_API_URL` / `VITE_INTAKE_KEY`)
— see D-008. React here is 19.0, which lacks `useEffectEvent`, so the widget uses a small
`useLatestCallback` instead. The relay lives in `app/Support`, the controller under `Api/`, and the
route is named `api.bug-report.store` to match this repo.

**Planora.** Board "BB-Internal". Auto-accept is off: a report lands under Feedback → Pending and
becomes a To Do card only when an Owner or Admin approves it. A report sent from the local widget on
2026-11-26 arrived there. **To finish on the server:** set `PLANORA_API_URL` and `INTAKE_KEY` in the
server `.env` after deploy and refresh the config cache.

### FEAT-002 — Cornerstone / spec home funnel · 🔵 Verified

Requested 2026-11-12. Spec-home sales need a second board so those leads can leave the main pipeline.

**Shape.** `leads.funnel` is `general` or `cornerstone`. Existing rows and website intake stay
`general` because the column default is `general` and `Api\LeadController` does not set it. Both
funnels use `Lead::STATUSES`. Changing funnel writes an activity and does not touch `status`,
`won_at`, or `lost_at`. The pipeline and its analytics take a validated `funnel` query and default to
`general`. The crew dashboard and the admin dashboard count only the sales funnel, so Cornerstone
deals do not mix into those numbers. A lead created from a board is saved into that funnel. The flat
`/leads` inbox still lists every lead.

**Verification.** Five new cases in `LeadPipelineTest`. Full suite 298 pass, 1757 assertions.
`vendor/bin/pint --dirty` clean. Local migration applied. In the browser, the Cornerstone board
started empty, Browser Check moved there and stayed in New, Cornerstone analytics showed 1 active
deal, and the lead was moved back to the sales board.

**Drop target.** The kanban used `closestCorners`, so a card held over a column title stayed closest
to the column it came from and that column did not highlight. The pointer now picks the column,
including the title, on every stage. Checked on all six empty columns at the title, just under it,
and in the middle.

### BUG-003 + TEST-002 — Case-insensitive search, PostgreSQL in CI · 🔵 Verified

Done in `19d88bc`. `whereLike()` / `orWhereLike()` macros lower both sides, so every driver matches
the same way; applied across the six search controllers. `tests.yml` now runs the suite twice, once
on SQLite and once on a `postgres:17` service.

**These two were done together on purpose.** The bug only existed on PostgreSQL and the suite only
ran on SQLite, so fixing the search without fixing CI would have left the fix unprovable. Confirmed
by reverting the controllers and running the new tests on PostgreSQL: 5 of 6 fail without the fix,
all pass with it, and SQLite passes either way.

**It immediately paid for itself.** The first full PostgreSQL run failed on the BUG-001 rollback
test, which dropped `project_budget_lines` — PostgreSQL refuses while other tables reference it by
foreign key, SQLite allows it. Switched to renaming the table.

**Not changed.** The `like` calls in `ProjectProposal::nextNumber` and `PurchaseOrder::nextNumber`
are prefix matches on generated uppercase numbers (`PROP-2026-%`), not user search.

### SEC-002 — Throttle and expire API credentials · 🔵 Verified

Done in `52a29bd`. Limiters are defined in `AppServiceProvider::configureRateLimiters` and applied in
`routes/api.php`: `api-login` is 5/minute keyed on email + IP (matching the web budget, and keyed so
one attacker cannot lock an employee out from another address); `api-leads` is 20/minute keyed on the
calling token, because that token ships with the public marketing site and each submission emails
every opted-in admin. `sanctum.expiration` is 30 days, overridable with `SANCTUM_EXPIRATION_MINUTES`.
`EmployeeController@destroy` now deletes the employee's tokens before soft-deleting them.

**Two things worth knowing.**

1. *A test caught a real hole in itself.* The first version of the expiry test read the token back
   from the database, where `plainTextToken` is null, so it sent an empty bearer and passed for the
   wrong reason. Rewritten to use the token from the login response.
2. *Sanctum's guard is resolved once per test process and cached in the container*, so an
   authenticated request made before `travel()` keeps the token alive afterwards. The expiry test
   therefore makes exactly one authenticated request. Each real HTTP request boots a fresh container,
   so this does not apply in production. A separate test covers the inside-the-window happy path.

**Follow-ups created.** SEC-005 (production env decision, and existing tokens invalidate on deploy)
and a note on PERF-006 to schedule `sanctum:prune-expired`.

### BUG-001 — Change order integrity · 🔵 Verified

Done in `19100d2`. `ChangeOrder::nextNumber()` locks the project's rows and the caller retries three
times; `decide()` and `revert()` both refuse unless the order is in the state they expect; approval
and revert each run in one transaction. `isPending()` replaced the inline status comparison in
`update()`.

**Deliberate non-fix.** Numbering is `max + 1` over surviving rows, so deleting the highest change
order hands its number to the next one. That is fine here and is now covered by a test that says so:
change order numbers are internal, and only pending orders can be deleted. Proposal and PO numbers
are customer- and supplier-facing, which is why those are guarded against reissue instead.

**Testing note.** The rollback test drops `project_budget_lines` mid-approval to force the second
write to throw. Two earlier attempts were discarded: a string-length overflow (SQLite ignores column
lengths) and a cascade delete of the parent project (which takes the change order with it).


---

## Known issues and risks

Open conditions that are not tasks, or are deliberate. Do not "fix" these without a decision entry.

- Any authenticated user can toggle any takeoff line's ordered/on-site flags, view any project's
  photos and cost estimates, and create tasks on any project. This is by design for a small crew.
- The price book stores decimal dollars while everything downstream stores integer cents.
  Conversion is centralized in `TakeoffCosting::toCents` (D-003).
- Three pairs of migrations share a timestamp prefix; ordering currently relies on filename sort.
- Photo processing is synchronous, decoding up to 10 files of 15 MB per request through GD. Large
  batches may exceed PHP memory limits. REF-002 may move this to a queue.
- `docs/` is gitignored and exists on one machine only. It contains the deployment runbook with
  production SSH details. Do not move it into a tracked path while the repository is public (D-005).
- SSR is configured in `vite.config.js` and `ssr.jsx` but never deployed; two files access `window`
  at module scope and would crash under it.

---

## Session protocol

**Starting.** Read this file. Verify the 🟡 In Progress task against the actual code. If nothing is in
progress, take the first task in "Next recommended tasks" whose dependencies are all 🟢 or 🔵.
Announce the task ID and its acceptance criteria before writing code.

**During.** Set the task row to 🟡 with a dated note when you start. Work on a branch named
`type/ID-slug`. If you discover a new problem, create a new task ID rather than widening the current
one. If the code contradicts this document, fix the document and note it in `SESSIONS.md`.

**Ending.** Run the test suite and lint. Update the task row (status, dated note, commit hash, the
test command you ran), "Current task", "Next recommended tasks", and recount the Progress table.
Append a session entry to `SESSIONS.md`. Append any architectural decision to `DECISIONS.md`. Commit
this file together with the code, or as `chore(status): session <date> [<IDs>]` if no code changed.
