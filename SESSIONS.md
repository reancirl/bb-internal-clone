# Session Log

Append-only. One entry per AI coding session, newest at the bottom. `STATUS.md` holds the current
state; this file holds the history of how it got there.

Each entry records: investigated, changed, tested, unfinished, problems, decisions, new task IDs,
and the recommended next task.

---

## 2026-09-05 · Session 0 · Full technical audit

**Investigated.** Complete read of the codebase at commit `f6dafa0`: all routes, 35 controllers, 30
models, 28 migrations, the `app/Support` classes, notifications, the console command, every page and
component under `resources/js`, the two PDF templates, seeders, factories, the test suite, and CI
configuration.

**Changed.** No project files. The audit is recorded in `AUDIT-2026-09.md` and published as an
artifact at https://claude.ai/code/artifact/dc7e72b3-9665-4d3f-a6ad-3e9ab356f5ab

**Tested.** Nothing run; this was a read-only audit.

**Unfinished.** All 44 tasks are 🔴 Pending. No code work started.

**Problems encountered.** The planned `.gitignore` change (un-ignoring `docs/`) was abandoned after
finding production SSH details in `docs/11-deployment.md` on a public repository. Tracking files were
placed at the repository root instead. See D-005.

**Decisions.** D-001 through D-005.

**New task IDs.** SEC-001..004, BUG-001..010, PERF-001..006, DB-001, TEST-001..005, REF-001..013,
ARCH-001..005, DX-001..002, UX-001. Forty-four tasks seeded into `STATUS.md`.

**Recommended next task.** SEC-001 — remove public registration. Independent, small, closes the
largest exposure.

---

## 2026-09-05 · Session 1 · Tracking system setup

**Investigated.** Existing repository conventions: commit style (`type: summary (roadmap #n)`),
branch naming, the GitHub remote (public), `ai-core/` prompt files, and the contents of `docs/`.

**Changed.** Added `CLAUDE.md`, `STATUS.md`, `DECISIONS.md`, `SESSIONS.md`, and `AUDIT-2026-09.md` at
the repository root on branch `chore/tracking-system`. `.gitignore` deliberately left unchanged.

**Tested.** No code changed, so no suite run. Files are documentation only and are not read by the
application, the build, or the deploy script.

**Unfinished.** The backlog itself: 44 tasks, all 🔴 Pending.

**Problems encountered.** `docs/11-deployment.md` appeared between the audit and this session and
contains the production server IP, SSH user, and app path. Since the repository is public, `docs/`
stays ignored and the tracking files moved to the root. Recorded as D-005 and reflected in SEC-004.

**Decisions.** D-005.

**New task IDs.** None.

**Recommended next task.** SEC-001.

---

## 2026-09-05 · Session 2 · SEC-001 remove public registration

**Investigated.** Every reference to registration across routes, controllers, pages, and tests. Two
assumptions in the task row turned out to be wrong: the login page already directs users to contact
an administrator (no signup link to remove), and the only other caller of `route('register')` was
the unrouted `pages/welcome.tsx`.

**Changed.** Branch `fix/SEC-001-remove-public-registration`, commit `13c225a`. Dropped the GET and
POST register routes with a comment explaining why; deleted `RegisteredUserController`,
`pages/auth/register.tsx`, and `pages/welcome.tsx`; rewrote `RegistrationTest`.

**Tested.** `./vendor/bin/phpunit` — 261 pass, 1452 assertions (was 260; removed 2 registration
tests, added 3). `vendor/bin/pint --test` fails and `npx tsc --noEmit` reports 3 errors, both
verified as pre-existing at baseline `f6dafa0` (which fails Pint and had 5 TS errors); deleting the
two pages removed 2 of them. Tracked by DX-002.

**Unfinished.** Nothing on this task.

**Problems encountered.** None.

**Decisions.** None new; the change follows the existing admin-creates-accounts model.

**New task IDs.** None. DX-001 was amended to note `welcome.tsx` is already gone.

**Recommended next task.** SEC-002 — throttle `POST /api/login` and `/api/leads`, set
`sanctum.expiration`, revoke tokens on employee deactivation.

---

## 2026-09-05 · Session 3 · SEC-002 API throttling and token expiry

**Investigated.** Confirmed all three gaps in code before starting: neither public API route had a
throttle, `sanctum.expiration` was `null`, and `EmployeeController@destroy` soft-deleted the user
without touching their tokens. Also noted that another session had merged UX-002 (login redesign)
into `main`; unrelated to this work, no conflict.

**Changed.** Branch `fix/SEC-002-api-throttle-token-expiry`, commit `52a29bd`. Added the `api-login`
(5/min, email + IP) and `api-leads` (20/min, per token) limiters in `AppServiceProvider`; applied
both in `routes/api.php`; set `sanctum.expiration` to 30 days via `SANCTUM_EXPIRATION_MINUTES`;
revoked tokens in `EmployeeController@destroy`. New `tests/Feature/Api/AuthThrottleTest.php`, the
first test file under `tests/Feature/Api`.

**Tested.** `./vendor/bin/phpunit` — 268 pass, 1506 assertions (261 before, plus 7 new).
`php artisan route:list -v` confirms both throttle middlewares are attached.

**Unfinished.** Nothing on this task.

**Problems encountered.** Two, both instructive. My first expiry test was vacuous: it read the token
back from the database, where `plainTextToken` is null, so it sent an empty bearer and would have
passed even with expiry disabled. After fixing it to use the login response token, it failed — and
the investigation showed Sanctum's guard is resolved once per test process and cached, so an
authenticated call made before `travel()` keeps the token valid afterwards. That is a test-harness
artifact, not a production flaw, since each real request boots a fresh container. The expiry test now
makes a single authenticated request, with a separate test for the inside-the-window path.

**Decisions.** None new. The 30-day window is a default, not a decision; SEC-005 asks the business to
confirm it.

**New task IDs.** SEC-005 (production env decision for `SANCTUM_EXPIRATION_MINUTES`; existing mobile
tokens stop working on deploy). PERF-006 amended to include scheduling `sanctum:prune-expired`.

**Bookkeeping fix.** The UX-002 session reused two IDs that were already taken: its asset task was a
second `PERF-001` and its lead-form bug a second `BUG-006`. Renumbered to `PERF-007` and `BUG-011`,
since "continue with PERF-001" would otherwise be ambiguous. The Progress counts were also stale —
recounted from the table: 51 tasks, 46 pending, 1 fixed, 2 verified, 2 deferred, and by priority
High 9 / Medium 19 / Low 21. Before adding a row, grep the table for the next free number.

**Recommended next task.** BUG-001 — change order numbering race, missing status guards, and the
missing transaction. Independent, and unblocks ARCH-001, ARCH-002, and TEST-003.

---

## 2026-09-05 · Session 4 · BUG-001 change order integrity (and UX-002 verification)

**Investigated.** Read `ChangeOrder`, `ChangeOrderController`, and the existing seven tests, and
confirmed all three defects. Compared against `ProjectTask::nextNumber`, which is the pattern the
codebase already uses for safe numbering.

**Changed.** Branch `fix/BUG-001-change-order-integrity`, commit `19100d2`. Added
`ChangeOrder::nextNumber()` (lock plus caller retry) and `isPending()`; guarded `decide()` and
`revert()` on the status they expect; wrapped both in `DB::transaction`; switched `update()` to the
new helper. Seven new test cases.

Also moved UX-002 to 🔵 Verified after the maintainer did the manual visual pass on `/login`.

**Tested.** `./vendor/bin/phpunit` — 275 pass, 1537 assertions (268 before).

**Unfinished.** Nothing on this task.

**Problems encountered.** Three of my own test attempts were wrong before they were right, which is
worth recording. (1) I asserted that deleting CO-2 makes the next number 3; it is 2, because
numbering is `max + 1` over surviving rows. Rather than change the code I documented the behavior in
a test, since change order numbers are internal and only pending ones can be deleted. (2) The
rollback test first tried a string-length overflow to force a failure — SQLite ignores column
lengths. (3) It then tried deleting the parent project, which cascades the change order away. The
working version drops `project_budget_lines` mid-approval.

**Decisions.** None new. The deleted-number behavior is documented on the task rather than raised to
a decision, because it restates the existing distinction between internal and customer-facing
numbers (D-003 territory).

**New task IDs.** None. TEST-003 was satisfied by this work and marked verified alongside BUG-001.

**Recommended next task.** BUG-003 — case-sensitive `like` means directory and price-book search
silently misses rows on PostgreSQL while SQLite tests pass. Pairs naturally with TEST-002, which is
the reason the bug is invisible in CI today.

---

## 2026-09-05 · Session 5 · BUG-003 + TEST-002 case-insensitive search and Postgres in CI

**Investigated.** Found 16 search `like` calls across six controllers (trade partners, vendors, price
book; web and API), plus two in `ProjectProposal`/`PurchaseOrder` that are prefix matches on
generated uppercase numbers and were deliberately left alone. Confirmed a local PostgreSQL 17.2 was
available to test against.

**Changed.** Branch `fix/BUG-003-case-insensitive-search`, commit `19d88bc`. Added `whereLike()` and
`orWhereLike()` macros in `AppServiceProvider` and applied them across the six controllers. Added a
`postgres:17` service to `tests.yml` and a second suite run against it. New `tests/Feature/SearchTest.php`
with six cases.

**Tested.** 281 pass on SQLite and 281 on PostgreSQL, 1637 assertions each. Crucially, the new tests
were checked against the *old* code on PostgreSQL: 5 of 6 fail, which is the evidence that they
actually cover the bug rather than passing vacuously.

**Unfinished.** Nothing on this task.

**Problems encountered.** The first full PostgreSQL run failed, which is exactly what TEST-002 exists
for. My BUG-001 rollback test dropped `project_budget_lines` to force a failure; PostgreSQL refuses
because `change_orders` and `bid_requests` reference it by foreign key, while SQLite allows it.
Switched to renaming the table, which behaves the same on both drivers. Worth noting for future
sessions: schema manipulation inside tests must now work on both engines.

**Decisions.** None new. The macro approach was chosen over `ilike` because `ilike` is
PostgreSQL-only and would break the SQLite test run.

**New task IDs.** None.

**Recommended next task.** BUG-005 — the empty `withExceptions` means every 403, 404, and expired
session renders Laravel's HTML error page inside Inertia's modal. It has the widest user-visible
effect of anything remaining, and it unblocks TEST-005.

---

## 2026-11-09 · Session 6 · DX-003 test paths, FEAT-001 SMS lead alerts

**Investigated.** The maintainer asked how website leads reach this app. The intake runs in the
separate `bb_website_revamp` Next.js app on the production server: Buildertrend's contact-form email
goes to Gmail, then Resend inbound, then `/api/leads/inbound` on the website, which parses it and
calls this app's `/api/leads`. Buildertrend only emails for contact-form leads (its notification
settings have no event for leads created any other way), so leads from other sources never arrive.
The server's `bb-internal` checkout matched `main` (`19405f5`) with a clean tree. A configuration issue in the
website app was reported to the maintainer directly; it lives in that repository, not here.

**Changed.** Work is on `lowe-dev`, the maintainer's dev-server branch (their choice, in place of a
per-task branch). Pushes from this session are refused by GitHub (no app access), so work is handed
over as git bundles. `7185890` DX-003. FEAT-001 in the following commit.

**Tested.** `./vendor/bin/phpunit` 293 pass on SQLite and on PostgreSQL 16. Pint and Prettier clean on
changed files; `tsc` shows only the existing BUG-011 error. Browser pass on the profile page.

**Unfinished.** FEAT-001 needs one real send through textbee to the maintainer's phone.

**Problems encountered.** 17 tests failed on a fresh Linux checkout: Inertia's test helper looks for
`resources/js/Pages`, this repo uses `pages`, and earlier sessions ran on a case-insensitive
filesystem. Fixed as DX-003.

**Decisions.** None new.

**New task IDs.** DX-003, FEAT-001.

**Recommended next task.** Confirm FEAT-001 with a real text. Then BUG-005 as before.

---

## 2026-11-12 · Session 7 · FEAT-002 Cornerstone lead funnel

**Investigated.** The CRM has one kanban at `/admin/leads` and one analytics page, both loading every
lead. `Lead` had statuses and no funnel. Website intake creates a lead with `source = website` and
does not choose a board.

**Changed.** Branch `feat/FEAT-002-cornerstone-lead-funnel` (from `lowe-dev`). `leads.funnel` with
default `general`. Pipeline, analytics, and both dashboards filter by funnel. Create and edit can set
the funnel. A move logs an activity and leaves the stage alone. The kanban drop target follows the
pointer, so a card over a column title highlights that column.

**Tested.** `./vendor/bin/phpunit` 298 pass, 1757 assertions. `vendor/bin/pint --dirty` clean. Local
`php artisan migrate` applied `2026_11_12_000001_add_funnel_to_leads_table`. Browser: empty
Cornerstone board, moved Browser Check onto it (stayed in New), analytics showed that one deal, then
moved the lead back.

**Unfinished.** Nothing on the funnel. The email-notifications checkbox hide ships in its own commit
and is not part of FEAT-002.

**Problems encountered.** None in the feature. `tsc` still reports the existing BUG-011 error, plus
`dashboard.tsx` reading `submitted_at`, which is not on the Lead type and was already true before
this change.

**Decisions.** D-006.

**New task IDs.** FEAT-002.

**Recommended next task.** BUG-005.

---

## 2026-11-16 · Session 8 · FEAT-003 HubSpot lead intake

**Investigated.** Google Ads and Meta leads are created as HubSpot contacts. Make cannot be used to push them.

**Changed.** `POST /api/webhooks/hubspot` verifies HubSpot's v3 signature, reads the new contact, and stores `google_ads`, `meta_ads`, or `hubspot` on the sales board. The same contact id does not notify again. Cherry-picked onto `main` without FEAT-001. The HubSpot project beside this repo points at `https://internal.buffalobuiltusa.com/api/webhooks/hubspot` and is not uploaded.

**Tested.** `./vendor/bin/phpunit` 303 pass, 1783 assertions on `feat/FEAT-003-make-lead-webhook` before the main commit.

**Unfinished.** The HubSpot app is not uploaded. Production still needs `HUBSPOT_CLIENT_SECRET` and `HUBSPOT_ACCESS_TOKEN`, and `php artisan migrate`.

**Decisions.** HubSpot posts contact creation to this app.

**New task IDs.** FEAT-003.

**Recommended next task.** Upload the HubSpot project after this commit is on the server. Then BUG-005.

---

## 2026-11-19 · Session 9 · FEAT-001 RingCentral replaces textbee

**Investigated.** Text alerts are FEAT-001. The code is on `lowe-dev` (`5f4d8d3`), not on `main`.
`SmsSender` was bound from `SMS_DRIVER` to `LogSmsSender` or `TextbeeSmsSender`. RingCentral's SMS
API authenticates with a JWT exchanged at `/restapi/oauth/token`, then posts to
`/restapi/v1.0/account/~/extension/~/sms` from a number on that extension.

**Changed.** Branch `feat/FEAT-001-ringcentral-sms` from `lowe-dev`. `RingCentralSmsSender` replaces
`TextbeeSmsSender`. The access token is cached until a minute before it expires. Profile, message
text, and the test-text button are unchanged. Local `.env` was switched from `SMS_DRIVER=textbee` to
`log` with empty RingCentral keys, so a removed driver cannot throw. That file is gitignored.

**Tested.** `./vendor/bin/phpunit` 299 pass, 1762 assertions, on SQLite. `vendor/bin/pint --dirty` clean.
No browser pass: the profile page was not changed.

**Unfinished.** Nothing on the sender. A real test to `+12266399311` was accepted by RingCentral on
2026-11-19 and the phone received it. The maintainer asked to ship this to production.

**Problems encountered.** A second `Http::fake()` in one test stacked on the first stub instead of
replacing it, so the empty-token case was split into its own test.

**Decisions.** D-007.

**New task IDs.** None. FEAT-001's scope changed; the row was edited, not cloned.

**Recommended next task.** Ship FEAT-001 to production, then BUG-005.

---

## 2026-11-26 · Session 10 · FEAT-004 bug report widget from SS LawnOps

**Investigated.** SS LawnOps' widget (`81720ac` in that repo): floating button → `POST /api/bug-report`
→ `PlanoraFeedbackRelay` → Planora intake. Pure form logic sits in `lib/feedback.ts`; the relay has
10 feature tests. This app is on React 19.0 (no `useEffectEvent`) and uses Ziggy, not Wayfinder.

**Changed.** Branch `feat/FEAT-004-bug-report-widget` from `main`. Added `App\Support\PlanoraFeedbackRelay`,
`Api\BugReportRelayController`, the `api.bug-report.store` route with `throttle:api-bug-report`, the
`PostTooLargeException` mapping, `services.planora` config, `.env.example` keys,
`components/feedback/feedback-widget.tsx`, `lib/feedback.ts`, and the mount in `app.tsx`.
Dropped LawnOps' browser-direct mode (D-008).

**Tested.** `./vendor/bin/phpunit` 301 pass, 1774 assertions (10 new in `BugReportRelayTest`).
`vendor/bin/pint --test` passed on the changed PHP. ESLint and Prettier clean on the new files.
`npx vite build` succeeded. `tsc --noEmit` shows the same 3 errors as `main` (BUG-011, BUG-012).

**Unfinished.** Server `.env` keys, after deploy. Locally the intake key is set; a title-less request
through the relay returned Planora's 422, and a real report from the browser arrived in Planora's
Feedback queue as Pending (auto-accept is off), so FEAT-004 is 🔵.

**Problems encountered.** None in the port. `tsc` surfaced an untracked type gap on the dashboard.
`main` had moved (FEAT-001 merged in PR #4); merging it conflicted only in the tracking files, kept
both sides. Recounting the rows showed the "by priority" line was already off on `main` (it said
High 7 · Medium 18; the rows give High 6 · Medium 19), so it was corrected.

**Decisions.** D-008.

**New task IDs.** FEAT-004, BUG-012.

**Recommended next task.** Merge and deploy FEAT-004, set the server `.env` keys. Then BUG-005.

---

## 2026-12-05 · Session 11 · FEAT-006 turn split and FEAT-007 quick assign

**Investigated.** The client's request (split Qualified and Proposal Sent into their turn / our turn,
day and week boxes since contact, a hideable Ghosted section, and assigning from the board). Read
the pipeline after `37d8197` (custom columns): `LeadStage`, `LeadStageController`, `LeadController`,
`admin/leads/index.tsx`, `lead-card.tsx`.

**Changed.** Branch `feat/FEAT-006-lead-turns-and-assign` from `main`. Migration
`2026_12_05_000001_add_follow_up_turns_to_leads` (`leads.turn`, `leads.last_contacted_at` with a
backfill from activities, `lead_stages.tracks_turns`). `Lead::recordContact`; `LeadController@update`
accepts `turn` and logs turn and assignee changes; `storeActivity` records contact inside a
transaction. New `components/leads/turn-sections.tsx`; assignee and turn dropdowns on `LeadCard`; a
"Split by turn" item in the column menu. `submitted_at` added to the `Lead` type (closes BUG-012).
Pint's blank-line fix in `Lead.php`.

**Tested.** `./vendor/bin/phpunit` 323 pass, 1932 assertions. `vendor/bin/pint --test` on the changed PHP.
`npx tsc --noEmit` (only BUG-011 left). Local PostgreSQL migration applied, which also ran the
pending `2026_11_16` external-id migration on this machine. Headless Chromium pass on `/admin/leads`;
it changed three demo leads (Dale → Their turn, Angela → Matt Hensley, back to Our turn) and logged
activities on them.

**Unfinished.** Review, merge, deploy with `php artisan migrate`. The client has not seen it yet.

**Problems encountered.** `37d8197` (custom columns) went to `main` without a `STATUS.md` row and
changed what D-006 says: each funnel now has its own editable columns, seeded the same. Recorded as
FEAT-005 (🟢, no browser pass recorded). D-006 itself was left as it was.

**Decisions.** D-009.

**New task IDs.** FEAT-005 (retroactive), FEAT-006, FEAT-007.

**Recommended next task.** Merge FEAT-006/007 and get the client's feedback on the box ranges. Then
BUG-005.

---

## 2026-12-09 · Session 12 · FEAT-008 dev board

**Investigated.** The request: another kanban, for development updates, with To Do, In Progress, For
Testing, and Done. The maintainer chose dev-task cards (not leads) and admin-only access.

**Changed.** Branch `feat/FEAT-008-dev-board` from `main`. Migration `2026_12_09_000001_create_dev_tasks_table`,
`DevTask` model with fixed statuses and `moveTo()`, `DevTaskController` (index, store, update, destroy)
under the admin route group, `pages/admin/dev-board/index.tsx`, `components/dev-board/task-card.tsx`
and `task-form-modal.tsx` (`useForm`, `useConfirm`, `route()`), `types/dev-board.ts`, and a "Dev Board"
sidebar item. Cards sort by priority, then age.

**Tested.** `./vendor/bin/phpunit` 331 pass, 1999 assertions (8 new in `DevBoardTest`). Pint clean on
the new PHP. `tsc --noEmit` reports only BUG-011. ESLint and Prettier clean on the new files. Local
migration applied. Headless Chromium on `/admin/dev-board`: created a task, dragged it to For Testing,
opened it, deleted it; no console errors.

**Problems encountered.** The first browser run could not find the card's edit button: spreading
dnd-kit's `attributes` gave the card `role="button"`, which hides the controls inside it from the
accessibility tree. The card now takes only the pointer listeners, as `LeadCard` already does.
`routes/web.php` still has one unused import and `app-sidebar.tsx` still fails Prettier; both were
like that on `main` (DX-002).

**Decisions.** None.

**New task IDs.** FEAT-008.

**Recommended next task.** Merge and deploy FEAT-008 (`npm run build`, `php artisan migrate`). Then BUG-005.

**Later the same session: admins can add columns (FEAT-008 scope widened).** The maintainer asked to
allow new columns. The fixed `status` string became a `dev_board_columns` table (label, position,
`marks_done`), seeded with the four originals; `dev_tasks.dev_board_column_id` replaces `status`
(restrict on delete). Because FEAT-008 was never merged or deployed, the single migration was
rewritten in place and re-run locally (`migrate:rollback --step=1` on an empty `dev_tasks`), not
followed by a second one. New `DevBoardColumnController`: add at a chosen position (renumbers
positions inside a transaction holding a lock on every column), rename, delete only when empty and
never the last column. UI: "Add column" in the header, at the end of the board, and "Add column after"
in each column's menu; rename and delete in the same menu, with delete disabled while the column has
tasks. A card now counts as done when it has `completed_at`, so any `marks_done` column works.
`./vendor/bin/phpunit` 336 pass (13 in `DevBoardTest`); Pint, ESLint, Prettier clean on the changed
files; `tsc` only BUG-011. Browser pass: added Code Review after In Progress, added a task into it,
delete was disabled, renamed it, dragged the task to Done (stamped), deleted the empty column; no
console errors.

**Later still: column reorder and color (FEAT-008).** The maintainer asked for column switching and
color changing, as on the CRM pipeline. `dev_board_columns.color` (seeded with the colors the four
defaults already showed) and `PATCH /admin/dev-board-columns/order`, which takes every column id once
and refuses a stale list. Column update takes a label, a color, or both. The CRM palette moved from
`stage-settings.tsx` to `lib/column-colors.ts` so both boards share it. UI: a grip handle drags a
column (tasks still drag by the card), Move left / Move right and Change color in the column menu,
and colored columns get the CRM-style tint. The single migration was again rewritten in place and
re-run locally. **Mistake:** the rollback ran even though the check before it found one task on the
local board (not one of the browser-test tasks), so that local task was lost; production was never
touched. `./vendor/bin/phpunit` 338 pass (15 in `DevBoardTest`); Pint, ESLint, Prettier clean;
`tsc` only BUG-011. Browser pass: recolored For Testing, moved Done left by the menu, dragged To Do by
its grip, the order survived a reload; the CRM color dialog still lists 18 swatches; no console errors.
The local columns were put back in their default order and colors afterwards.

**Last: drag animation (FEAT-008, new FEAT-009).** The maintainer asked that dragging a column look
like dragging a card, on the dev board and then on the CRM pipeline too. Both boards dropped
`useSortable` for columns in favour of `useDraggable` (grip as activator) plus `useDroppable` on the
same element: the column stays in place faded (`opacity-40` on the dev board, `opacity-50` on the
CRM, matching each board's card), a `ColumnPreview` copy follows the pointer in the `DragOverlay`, and
the column under the pointer gets the same outline a card drop gets. Column drags now use pointer
collision like card drags. On the CRM the tint logic moved into `columnSurface()` / `columnAccent()`
so the preview matches. Browser pass on both boards, with mid-drag screenshots; the local CRM and dev
board column orders the test changed were put back. `./vendor/bin/phpunit` 338 pass; `tsc` only
BUG-011; ESLint shows only the two `any` errors already on `main` in `admin/leads/index.tsx`.
New task ID: FEAT-009.

**Fix: dropped columns snapped back first (FEAT-008, FEAT-009).** The maintainer saw a dropped column
return to its old place and then jump to the new one. Two causes: `DragOverlay`'s default drop
animation flew the copy back to the column's original spot, and the CRM kept the server's order until
the reorder request came back. Column drags now pass `dropAnimation={null}` (tracked with a
`lastDragKind` state that survives the drop render), and the CRM holds a `pendingOrder` that shows the
new order at once and is cleared by fresh props or rolled back on a validation error. Card and lead
drags keep their drop animation. Browser check with the reorder request held for 2 s: both boards
showed the new order 50 ms after the drop with no copy left behind (To Do moved between For Testing
and Done on the dev board, as the maintainer described). Local column orders restored afterwards.

**Fix: the reorder toast came late (FEAT-008, FEAT-009).** The new order showed at once, but the
"Columns reordered." toast waited for the server, because it came from a flash on the response. Both
reorder endpoints (`LeadStageController@reorder`, `DevBoardColumnController@reorder`) now return
without a flash, and the boards show the toast themselves at drop time (and on Move left / Move
right); errors still roll back with an error toast. The CRM "Manage columns" dialog, whose list only
moves after the server answers, shows the toast in its success callback. `DevBoardTest` now asserts
no flash. `./vendor/bin/phpunit` 338 pass; Pint clean; `tsc` only BUG-011; ESLint only the two
existing `any` errors. Browser check with the reorder request held 2 s: on both boards one toast was
on screen 50 ms after the drop and there was still exactly one after the response. Local column
orders restored afterwards.

---

## 2026-12-09 · Session 13 · UX-003 Projects in the sidebar

**Asked.** A new developer could not find Projects in the app; the maintainer asked for a sidebar
link instead of typing `/projects`.

**Changed.** Branch `dev-kev`. `app-sidebar.tsx`: the Projects item
(`FolderKanban`) moved out of the commented "Hidden features" list into the Operations group, so
both roles see it. The other hidden modules stay hidden. Prettier also collapsed the `lucide-react`
import onto one line; that file already failed `prettier --check` on `main`.

**Tested.** `./vendor/bin/phpunit` 338 pass, 2071 assertions (rebased onto the FEAT-008 merge). `eslint` and `prettier --check` clean on
`app-sidebar.tsx`. `npx tsc --noEmit` reports only BUG-011. No browser check yet, so the row is 🟢.

**Environment.** This machine was set up from scratch: Composer, `npm ci`, and a local PostgreSQL 17
with `pdo_pgsql` enabled in `php.ini`, matching the `.env` the developer wrote. `composer run dev`
does not work on Windows because `pail` needs `pcntl`; run `artisan serve`, `queue:listen`, and
`npm run dev` separately.

**Unfinished.** Browser check of the sidebar for admin and crew, then merge.

**New task IDs.** UX-003.

**Recommended next task.** BUG-005.

---

## 2026-12-10 · Session 14 · FEAT-010 blog CMS and feed

**Asked.** A CMS and blog for the company website, without AI or auto-created posts for now, on the
`dev-kev` branch. Earlier in the session the maintainer settled the shape: a static website that
reads a blog feed, admin-only editing, no import of old posts; AI drafting and an Elementor-style page
builder come later.

**Changed.** `dev-kev` fast-forwarded to `main` (`464a156`). Migration `2026_12_10_000001_create_blog_tables`
(`blog_categories`, `blog_media`, `blog_posts`). Models `BlogPost`, `BlogCategory`, `BlogMedia`;
`app/Support/BlogHtml`, `BlogMediaStorage`, `BlogFeed`; job `RebuildStaticSite`; controllers
`BlogPostController`, `BlogCategoryController`, `BlogMediaController`, `BlogRssController`,
`Api\BlogController`; `api-blog` limiter; `services.static_site` config and two `.env.example` keys.
Frontend: `pages/admin/blog/{index,edit,media,preview}.tsx`, `components/blog/*`, `types/blog.ts`,
`.blog-prose` styles, Blog in the admin sidebar. New packages: `symfony/html-sanitizer` ^7.4 (8.x
needs PHP 8.4; the project allows 8.2), and TipTap 3 (`@tiptap/react`, `pm`, `starter-kit`,
`extension-image`, `extensions`). Pint also removed the unused `Inertia` import from `routes/web.php`.

**Tested.** `./vendor/bin/phpunit` 360 pass, 2245 assertions, on SQLite and on a local PostgreSQL 17
`bb_test` database (22 new cases). `npx tsc --noEmit` reports only BUG-011. ESLint and
`prettier --check` clean on the new and changed frontend files. `vite build` succeeds. HTTP smoke on the
local server: the three admin pages render their components; a post published through the real
endpoint appeared in `/api/blog/posts` with its `<script>` stripped and in the RSS feed; the queue
ran `RebuildStaticSite`; the post was deleted afterwards. Then a headless Chrome pass (puppeteer-core
driving the installed Chrome, kept outside the repo): added a category, uploaded an image and set its
alt text, wrote a post with the toolbar, an inline image, a cover, a category, and tags, published,
updated, previewed, and checked that an empty body cannot be published. No console errors. It found
two problems, both fixed: the editor overflowed at 390 px (its grid had no base column size; now
`grid-cols-[minmax(0,1fr)]`), and a heading as the first block left a gap (`.blog-prose > :first-child`).
It also found that wide tables widen the page on phones app-wide, which is older than this work: UX-004.
FEAT-010 moved to 🔵.

UX-004 then fixed in the same session: the sidebar layout's content column was a flex child without
`min-w-0`, so it grew to its widest table. A 390 px sweep of all 27 app pages afterwards found two
header button rows that did not wrap (project page, Proposals): UX-005, fixed with `flex-wrap`. Every
page now has 0 px page-level overflow at 390 px.

Then an SEO review of the blog, at the maintainer's request. Content-side SEO was in place (slugs,
search title and description with limits, H2–H4 only, dates, image sizes); the page-level tags belong
to FEAT-011. Two gaps were fixed: FEAT-015, renaming a published post now leaves a redirect (D-011);
FEAT-016, the editor asks for alt text and blank alt text is filled from the media library. The
first fill version would have doubled the `alt` attribute, because the sanitizer writes a blank alt
as a bare `alt`; the exact-output test caught it. The third gap, WebP images, is FEAT-017. The
browser pass for these renamed the sample post and uploaded "deck-photo.jpg" (now described) to the
library; the post's address was restored and its test redirects removed in the local database.
`./vendor/bin/phpunit` 368 pass; blog tests also on PostgreSQL.

Then FEAT-017, WebP: uploads keep WebP renditions next to the JPEGs, the feed offers them (cover URLs,
`<picture>` around body images), and `php artisan blog:media-webp` backfills older images. On the
two demo images (a synthetic gradient, so better than real photos will do) full size went from 65 KB
to 8 KB. `./vendor/bin/phpunit` 371 pass; blog tests also on PostgreSQL. The local database was
migrated and backfilled.

Then the maintainer asked for a bug sweep. The first pass fixed every open bug across the app, but
the maintainer wanted only blog and CMS bugs fixed: those non-blog changes were taken out unmerged
and kept as `../bb-internal-clone-patches/bug-sweep-2026-12-10.patch` (outside the repository) and
as `git stash` "bug sweep 2026-12-10 (non-blog)"; their task rows are unchanged. The maintainer had
committed the blog work as `755625a` meanwhile. A review of the blog CMS then found BUG-013 to
BUG-017. BUG-013 was reproduced first: a 1.3 MB, 24 MP JPEG exhausted 128 MB. The new test draws its
fixture with a raised limit and uploads under 128M. `./vendor/bin/phpunit` 377 pass on SQLite and
PostgreSQL. The test upload in the local library was deleted.

**Unfinished.** Review and merge. The browser pass left a sample post ("Getting your deck ready for
a Wyoming winter"), its image, and the "Decks & Patios" category in the local database.
Deploy: `composer install`, `npm run build`,
`php artisan migrate`.

**Problems encountered.** `STATUS.md` still said UX-003 and FEAT-008 were waiting for merge; both are
on `main` (`464a156`, `557cf75`). Corrected in "Current task".

**Decisions.** D-010, D-011.

**New task IDs.** FEAT-010, FEAT-011, FEAT-012, FEAT-013, FEAT-014, UX-004, UX-005, FEAT-015, FEAT-016, FEAT-017, BUG-013, BUG-014, BUG-015, BUG-016, BUG-017.

**Recommended next task.** Merge FEAT-010, then FEAT-011 once the site's branding,
page list, and copy are available. Otherwise BUG-005.

## 2026-12-11 · Session 15 · FEAT-014 page builder (internal half)

The maintainer asked for Elementor-style editing of the website through the API, before FEAT-011,
with the editor fully inside this app, starting with the service pages. The website repository is
`../bb_website_revamp` (Next.js 16, every page hand-written; the service pages share about ten
section patterns). Built on `feat/FEAT-014-page-builder` from `dev-kev`: `site_pages`, the Puck
editor at `/admin/site-pages` with ten blocks matching the service page sections, the
`SitePageBlocks` save gate, the public `/api/pages` and `/api/page?path=` feed, and
`RevalidateSitePages` (D-012). The blog editor's image picker props moved to
`BlogMediaController::pickerProps` so both editors share them; media payloads now include `uuid`.
Puck's default CSS loads a font from Puck's CDN, so the editor imports `no-external.css`.

`./vendor/bin/phpunit` 390 pass on SQLite and PostgreSQL 17. Headless Chrome on the local server
passed the list, editor preview, field edit, drag-in, save, publish, and phone preview. The first run
logged "Invalid hook call" while Vite's dev server bundled Puck for the first time; later runs were
clean. Test pages were removed from the local database.

**Unfinished.** The website half (block components, `/api/revalidate`, service pages reading the
feed with fallback), the service pages copied into drafts, and a browser check of the image picker
in the editor. Pint run over the whole tree also reformatted ten unrelated files; those changes were
reverted.

**Problems encountered.** `STATUS.md` said the BUG-013 to BUG-017 fixes were uncommitted; they are
`a14cda5`. FEAT-011 described a new Astro site; the site already exists in Next.js. Both corrected.

**Decisions.** D-012.

**New task IDs.** None.

**Recommended next task.** Finish FEAT-014 in `bb_website_revamp`.

**Continued: website half and service page import.** The maintainer asked for the steps proposed:
import the service pages as drafts, connect the website, test both apps together, and not to commit
yet. `php artisan site-pages:import` creates drafts from `database/data/site-pages/*.json`, which a
throwaway script generated from the website's page code. Comparing each page with its built-in
version found layout variants the blocks lacked, so the schema gained a Comparison block, list styles
(lines, compact, boxes), FAQ layouts (heading beside or above) and a featured project layout. In
`bb_website_revamp`: `src/lib/cms.ts`, `src/components/cms/blocks.tsx`, `/api/revalidate`, and the
nine service pages render published content and fall back to their built-in page.

Checks: `./vendor/bin/phpunit` 391 pass on SQLite and PostgreSQL 17; Pint, Prettier and ESLint clean
on the changed files; `tsc` only BUG-011; website `tsc`, `eslint`, `next build` clean. With all nine
pages published, headless Chrome found identical text, images, links, titles and descriptions, and
equal page heights at 1440 px. A heading edited in the editor and published reached the local
website in about 4 s and was restored.

**Problems encountered.** `test_the_revalidate_call_reaches_the_website_only_when_configured` read
the local `.env`, so it failed once `STATIC_SITE_URL` was set for the joint test; it now clears the
config itself. A restart of `next start` left the old server process on port 3000, so the first
comparison ran against the old build. Next's data cache kept pre-change pages until
`/api/revalidate` was called.

**Unfinished.** Image picker browser check in the editor. Nothing is committed in either repository.

**Continued: home page.** The maintainer asked for the home page next. It needed five new blocks
(hero over a full photo, photo beside text, features with icons, photo cards, customer reviews) and
options on three (cards that link, a full-width FAQ whose answers allow **bold**, links and bullet
lists, an outlined second CTA button). Figures the site computes from its home model catalogue stay
automatic: admins type `{startingPrice}` and similar, and the website fills them in. The home page's
search title keeps its absolute form (no "| Buffalo Built" suffix). Its draft comes from
`database/data/site-pages/home.json`.

Checks: `./vendor/bin/phpunit` 392 pass on SQLite and PostgreSQL 17; website `tsc`, `eslint` and
`next build` clean. The home page and all nine service pages match their built-in versions in text,
images, links, metadata and section heights, including after a save through the editor.

**Problems encountered.** Laravel's TrimStrings middleware trims every saved field, so a hero
subtitle that relied on a trailing space lost it on the first editor save; the block now adds the
space. Headless Chrome keeps the prefetch of `/start-your-build` (redirected to `/` by the site's
`next.config.ts`) open, so the comparison script now waits for page load instead of an idle
network; visitors are not affected.

**Unfinished.** Image picker browser check; new editor pages are not yet shown by the website (no
catch-all route). Nothing is committed in either repository.

## 2026-12-11 · Session 16 · FEAT-014 design check and Elementor-style layer

The maintainer said the website design had changed. A pixel comparison at 1440, 768 and 390 px found
the builder copies of the ten connected pages drift from the hand-written designs (tablet call to
action, spacing in the areas, FAQ and project sections). The earlier "pixel equal" claim covered text
and section heights at desktop width only. All ten pages were unpublished locally, so the website
shows its own pages again; the hand-written page code was never modified beyond the published-content
check. Proposed to the maintainer: content-only editing of existing pages, page builder for new pages.

The maintainer then asked for more Elementor-style drag and drop. Added a Section block with column
layouts whose columns are Puck slots, eleven widgets with style options drawn from the site's fonts,
sizes and colours, a website `[...slug]` route for pages that exist only in the builder, and
`config/site_pages.php` so the editor refuses addresses of website pages that do not read builder
content.

Checks: `./vendor/bin/phpunit` 395 pass on SQLite and PostgreSQL 17; Pint, Prettier, ESLint clean;
`tsc` only BUG-011; website `tsc`, `eslint`, `next build` clean; headless Chrome drag-and-drop run
passed and the page rendered on the website.

**Problems encountered.** Puck's select fields store option values as JSON strings, which the
browser script had to use. `composer` is not on the Git Bash PATH; the dev servers were started with
the `npx concurrently` line from `composer.json`.

**Unfinished.** The maintainer's choice on content-only editing; image picker browser check; the
local test page `/fall-open-house`. Nothing is committed in either repository.

## 2026-12-11 · Session 16 (continued) · FEAT-018 content editing with the design locked

The maintainer deleted the test page `/fall-open-house`, asked for all the website's pages to be
editable, and agreed to content editing with the design locked, starting with `/cornerstone-estates`,
`/build-a-home`, `/gallery` and `/who-is-jesus`. Opened FEAT-018 rather than widening FEAT-014.

Built: page definitions in `resources/site-content/` (sections, typed fields, today's text as
defaults), `SiteContent` (definitions, defaults, checks on save, feed with library images resolved),
a `kind` column on `site_pages`, content pages added by `site-pages:import`, a section-by-section form
in the admin (no move or delete for these pages), and `kind` in the `/api/page` feed. Website:
`src/lib/page-content.ts`, `src/content/pages/*.json` (copied from the definitions' defaults), the four
pages reading their content with unchanged markup, and *italic* plus "> " highlighted paragraphs in
the shared rich text.

Checks: `./vendor/bin/phpunit` 405 pass on SQLite and PostgreSQL 17; HTML and screenshot comparison of
the four pages before and after (identical), also with the text served from the internal app; headless
Chrome edit, refusal, publish and list-item runs.

**Problems encountered.** Vite's dev server did not see the new Inertia page until the app entry was
touched. The browser test's triple-click did not select a whole field, so its first run published
mangled text locally; the four pages were reset to their original text and the test now uses
Ctrl+A. Found but not changed: the site's root title template adds "| Buffalo Built" to page titles
that already end with it (for example `/gallery`), which predates this work.

**Unfinished.** The other content pages; the image picker browser check. Locally the four pages are
published with their original text. Nothing is committed in either repository.

## 2026-12-11 · Session 16 (continued) · FEAT-018 phase 2

The maintainer asked to continue with the next batch. Added definitions for `/about`, `/about/team`,
`/about/careers`, `/how-it-works`, `/services`, `/learn`, `/learn/costs-pricing`,
`/learn/design-inspiration` and `/learn/home-buying`, written with a small generator in the session
scratchpad and copied to the website's `src/content/pages`. The website pages now read their content;
sections repeated across pages (split hero, closing call to action, cards, checklists, underlined
link) moved to `src/components/cms/content-sections.tsx` with the original markup.

Checks: HTML of all nine pages identical to before, both from the website's own text and from the
internal app; screenshots identical apart from lazy-loading noise; Team page edit through the form
reached the website in 5 s; `./vendor/bin/phpunit` 405 pass.

**Problems encountered.** The first HTML comparison found two invisible differences (React's text
marker between a label and its arrow, and the Careers hash link rendered by Next's `Link` instead of a
plain anchor); both fixed so the HTML matches byte for byte. One website build failed to download the
Inter font from Google Fonts and passed on retry.

**Unfinished.** The remaining content pages. Locally all 13 content pages are published with their
original text. Nothing is committed in either repository.

## 2026-12-11 · Session 16 (continued) · FEAT-018 phase 3

The maintainer asked to continue. Added definitions for the remaining 15 hand-written pages:
`/services/residential-remodeling`, `/communities`, `/learn/locations`, `/find-a-home` and its
collections, compare, models and move-in-ready pages, `/projects`, `/projects/by-model`,
`/accessibility`, `/privacy`, `/terms`, `/learn/tools/cost-calculator` and
`/learn/tools/budget-estimator`. The calculator pages got all their text, not only headings. The
three legal pages share `src/components/cms/legal-sections.tsx`. A new `choice` field type keeps
values the page depends on (case-study filter, feature icon) to a fixed list. Data that lives in the
website's lib (home models, community profiles, lots, drive times) stays in code.

`/start-your-build` was planned for this batch but the website redirects it to `/`, so it has no text
to edit.

Checks: HTML of all 15 pages identical to before, including metadata, both from the website's own
text and from the internal app; screenshots the same height at every width, with small differences
only where photos load lazily; a Projects edit through the form (title and a case study's filter)
reached the website in 2.6 s and was then restored; `./vendor/bin/phpunit` 406 pass.

**Problems encountered.** The first comparison showed the legal pages' link-preview descriptions
changed: they were shorter than the search descriptions, and the shared metadata helper used one for
both. Added an optional link-preview description field so they match again. Photos inside lists can
be empty when a library image is deleted, so list photos are skipped instead of breaking the page.
The website server's child process kept port 3000 after its task was stopped; stopped it by process
id.

**Unfinished.** Review and commit. Locally all 28 content pages are published with their original
text. Nothing is committed in either repository.

## 2026-12-14 · Session 17 · FEAT-014 image picker check and FEAT-018 review

The maintainer asked for the two open checks and will commit and push themselves.

**Image picker.** In headless Chrome, chose two media library photos on
`/services/residential-remodeling` (the design-build photo and the first service card's photo, which
sits inside a list) and published. The editor previews switched to the library photos and the website
showed both 1.1 s after publishing; the page was then restored to its original photos and its HTML
matched the original again.

**Problems encountered.** (1) The website refused to load the library photos: Next.js 16 will not
fetch images from a private address, and locally the internal app is `127.0.0.1`. `next.config.ts`
now allows that only when `INTERNAL_API_URL` points at this machine, so production is unchanged.
(2) The published photos carried the previous photos' alt text; logged and fixed as BUG-018.

**Review.** Opened all 28 content editors: no console errors, no broken photos, nothing differing
from the original text, every website page loads. Two usability fixes in the form: text boxes grow
to show their whole text (Terms paragraphs were cut to three lines), and list items show their first
text beside their number. `./vendor/bin/phpunit` 406 pass; Prettier, ESLint, `vite build`, website
lint clean.

**Unfinished.** Commit and push, by the maintainer. Both repositories are uncommitted.

## 2026-12-14 · Session 17 (continued) · FEAT-018 phase 4: home and service pages

The maintainer asked that the home page and the nine service pages keep the website's own design
while all their content becomes editable. Those 10 pages were the page builder's connected pages, so
they moved to content editing (design locked), like the other 28.

**Done.** 10 definitions in `resources/site-content/` with every text, list, card, project (up to five
photos, with During/After labels on Stick & Timber), FAQ, button and photo; the home page's FAQ
answers keep their bold text, links and bullet list. On the website, the sections the service pages
share live in `src/components/cms/service-sections.tsx` with a prop for each variant the pages use
(tone, card hover, cost list style, FAQ beside or below the heading); sections only one page uses
stay in that page. `config/site_pages.php` now reserves the 10 addresses (the `connected` list is
gone), the builder seed files are removed and `site-pages:import` adds content pages only. The 10
local builder rows were backed up (scratchpad) and deleted before the change; they held no real edits
(the home copy held test typing).

**Checks.** HTML of all 10 pages identical to before, metadata included, both from the website's own
text and when published from the internal app; screenshots at three widths are the same height and
differ only where photos load lazily. Edited the home title, a FAQ answer with bold text and a project
photo label in the editor; each reached the website in about 2 s, then restored.
`./vendor/bin/phpunit` 406 pass; Pint clean; website `tsc`, `next build` clean.

**Problems encountered.** (1) Four service pages had a shorter link-preview description than their
search description; they got the optional link-preview field. (2) Stick & Timber's project photos
carry labels; project items got optional label fields. (3) A `git checkout` of the Kitchen page
discarded its uncommitted builder branch before the rewrite replaced it anyway; nothing else was in
it. (4) `npx eslint src` on the website fails with 3 older errors in untouched files; logged as BUG-019.

**Unfinished.** Commit and push, by the maintainer. Both repositories are uncommitted; the removed seed
files show as deleted, not staged.

## 2026-12-14 · Session 18 · Continue the home-model records handoff (FEAT-020)

The maintainer asked to inspect Claude's unfinished changes, fix inconsistencies, and continue.
Both repositories were already on `feat/FEAT-014-page-builder`. Internal home-model management,
import, API and tag refresh existed as uncommitted/untracked files; the website feed helper existed,
but actual pages still used hard-coded catalogues. Internal page/content work was already committed
as `ba0f0f4` and `a1a0149`, contradicting the older current-task summary.

**Done.** Connected Home, Find a Home, Cornerstone, model lists, compare, collections, pricing,
budget estimator, related-model links, sitemap, builder figures and all detail pages to shared
records. Kept the six detailed layouts and bound repeated facts to their record. Their existing
description, main photo, floor plan, feature titles and gallery captions were carried into seed
records and the built-in fallback. Hidden models stay directly reachable; empty feeds remain empty;
invalid feeds fall back as a whole. Old prototype model detail URLs now 404; actual model aliases
redirect to canonical pages. Added editable gallery captions, accurate refresh messages, decimal
price handling, PostgreSQL-compatible image-use checks, reserved-project-address validation and
guarded refresh-body validation. The lot map gets server catalogue props and subscribes to pointer
capabilities without a cascading effect. FEAT-019/D-013 were already taken on origin/main, so this
work is FEAT-020/D-014. See `HOME-MODELS-HANDOFF.md` for scope and release prerequisites.

**Verification.** `php vendor/phpunit/phpunit/phpunit`: 421 tests, 2,802 assertions, SQLite, pass;
15 tests/95 assertions in HomeModelTest. Targeted Pint, admin ESLint/Prettier and website model
integration ESLint pass. Internal `npm run build` passes. Website production build passes with
TypeScript and 72 prerendered pages. `npm run test:models`: 5 pass. Isolated production previews on
8100/3100 and a separate SQLite review database: 29 HTTP checks through actual session-authenticated
admin routes, including edits on all six detailed pages, collections/budget estimator, new model
figures, hidden direct links, lot updates, aliases and refresh authorization; review edits restored.
Stopped the review API and confirmed Home, Tie Hack and Compare return 200 using fallback data,
for 32 integration checks in total. Normal local data and normal website build output were retained.

**Problems resolved.** The first full suite found that Laravel converts blank feature rows to null;
adjusted cleaning to skip those while still rejecting invalid numeric/string lists. The HTTP check
needed the installed Inertia release's xxh128 asset version. Windows sandbox restrictions required
approved execution for Node test/build child processes and writes to the sibling website project.
No approval rejection occurred. Browser discovery returned no browsers, so screenshot comparison
and actual admin-screen interaction were not possible. An isolated Next build uses
`NEXT_DIST_DIR=.next-cms-review`; generated tsconfig additions were removed afterward.

**Still open.** Desktop/tablet/phone visual checks and staff usability acceptance; production setup
and validation; review/commit/merge in both repositories. No commit, push or deployment made.
Internal TypeScript still reports the known `contract_price_cents` error key in lead conversion;
website-wide lint still reports the older site-header effect and zoom-pane ref errors (BUG-019).
The map's related lint error was resolved as part of its model-prop integration. All changed model
files pass targeted checks. Models still warn that changing a slug breaks old links; no model slug
history was added. Source control still contains the maintainer's earlier website content changes.


## 2026-12-15 · Session 19 · Fix the six prioritized CMS gaps (BUG-020–BUG-025)

The maintainer requested all six high/medium fixes and asked whether every page is editable.
At the start, internal home-model work had been committed as ad09164; the website retained its
uncommitted integration work. Existing changes were preserved.

**Implemented.** Draft and published SitePage snapshots now block deletion of referenced library
photos, including nested fields. Library alt changes refresh every affected published page, in
batches capped at the website API limit of 20. Page edits use a site-pages data tag so publication,
unpublication and alt changes also update the sitemap. The website distinguishes deliberately empty
text/lists from missing or malformed fields; editor help matches that behaviour. Required layout
image slots retain their original image when cleared.

Model slug history has its own migration/table, reserves old addresses against other models and
follows the current record through chained renames, reclaim and deletion. Website canonical model
routes and aliases issue permanent redirects. Published builder pages enter the sitemap and leave
on unpublish. Detailed model metadata/FAQs derive current specifications; unchanged imported model
descriptions adapt to changed facts, garage features are conditional and legacy garage prose uses
current facts. Existing detailed-page layouts were retained.

**Verification.** Full PHP suite: 427 tests, 2,831 assertions, SQLite, pass. Website test:cms: 10 pass.
Both production builds pass; changed PHP Pint, admin lint and website integration lint pass.
CmsWebsiteCheck.mjs: 20 actual local admin/website checks pass, with review fixtures restored.
The first integration pass caught one remaining Piney Creek exterior-description slot; it was
corrected, the website rebuilt, and all six no-garage detail checks then passed. An isolated SQLite
database and ports 8100/3100 were used; no normal local database or .env file was changed.
Browser discovery again returned no available browsers, so no visual acceptance is claimed.

The existing HomeModelWebsiteCheck.mjs was rerun after the fixes: another 29 model/catalogue HTTP
checks passed and restored their fixtures, for 49 integration checks in this session.

**Coverage.** Audited every website page route against 38 content definitions. CMS-COVERAGE.md lists
all 38 forms and the remaining code-managed parts: main gallery collections, community/location
details, completed-project story/photos, shared navigation/footer/contacts, map artwork/drive times
and calculator/form behaviour. Model records and supported new builder pages are editable, but
existing layouts and all editorial/functional elements are not universally editable.

**Remaining.** Desktop/tablet/phone and staff acceptance, review/commit/merge, migration and matching
website deployment. Workflow enhancements such as revision history, model drafts/approvals and
refresh-delivery status remain separate work. Existing unrelated internal TypeScript and website
header/zoom lint issues remain documented. No commit, push or deployment was made by this session.

## 2026-12-16 · Session 20 · Resume and finish CMS gaps for testing (FEAT-021 / FEAT-022)

**Request.** Continue the saved work after the maintainer paused development overnight. The prior
approval decision remains: any admin may review/publish, including the person who submitted it.
Baseline internal commits now include `ad09164` (models) and `8549172` (six CMS fixes).

**Implemented.** Home-model drafts stay private until submitted and approved; changes after submission
require review again. Pages/models record author/action revisions, restore to drafts, preserve current
addresses and reject stale editor versions. Missing revision images prevent restoration. Admin CMS
Activity tracks queued/delivered/retry/failed/unconfigured refreshes with safe failure messages and
manual retry. Existing model records stay published during migration. Lot counts/order remain
explicit immediate updates. The new migration adds drafts/history/version/delivery tables/columns.

Expanded editing from 38 page definitions to 45 plus Website Settings. Connected gallery collections,
categories and photos; community profiles/location guides and their sitemap routes; map artwork,
landmarks and drive times; completed-project story/specifications/photos/links; six model wording
editors and finish illustrations; shared menus/footer/contact details/default metadata and contact
form availability. Model facts still have one record source. Completed-project facts remain historical.
Nested collection/photo fields can collapse for easier editing. Empty menus render safely.

**Corrections during checks.** Fixed duplicate imports, an old form-error key (BUG-011), header/zoom
lint issues (BUG-019), stale editor tokens advancing on validation failures, duplicate version props
and missing defaults in older published schemas. Missing schema fields now retain built-in content
while deliberate empty text/lists stay empty. The production build caught an empty-submenu crash;
the header now checks that submenu children exist before choosing a featured link. An HTTP check
was corrected to test the separate landmark and drive-summary fields on their actual pages.

**Verification.** Full SQLite backend suite: `php vendor/phpunit/phpunit/phpunit`, 438 tests / 2,944
assertions, pass. Eleven workflow cases cover private/review publishing, either admin approving,
stale saves, restores, missing/draft images, delivery/retry/error redaction, authorization, schema
compatibility, nested validation and unpublish/republish. Website `npm run test:cms`: 10 pass.
Actual local HTTP checks: 29 models + 20 prior CMS regressions + 16 expanded connections = 65 pass.
`CmsDefinitionParityCheck.mjs`: all 46 source definitions match website fallback content (omitted
optional blanks normalize consistently). Both production builds, both TypeScript checks, website
ESLint and targeted admin ESLint/Prettier/Pint/whitespace checks pass. The final build was refreshed
and smoke checked after restoring fixtures so no temporary review wording remained on tested pages.

**Isolation.** Used only `storage/app/cms-review.sqlite` and ports 8100/3100. Applied the new migration
and imported missing content editors there. Normal local database and environment files unchanged.
Browser discovery returned an empty list, so no screenshots, touch interaction or admin-screen
visual acceptance is claimed. Tests restore isolated content fixtures; revision/delivery test history
remains in the disposable database. No commit, merge, push or deployment was made.

**Remaining.** Responsive and staff acceptance; review both repositories; migrate/import missing
editors in the intended environment and release matching versions; verify an approved update live.
See `CMS-COVERAGE.md` and `HOME-MODELS-HANDOFF.md` for coverage and release prerequisites. The code
is ready for testing, not marked as a completed CMS release.

## 2026-12-16 · Session 21 · Restore the earlier drag-and-drop approach (FEAT-014)

**Request and scope.** The maintainer preferred the earlier drag-and-drop approach and selected
"Restore drag-and-drop editing while keeping home models, approvals and bug fixes." Checked the
latest `origin/dev-kev` with `git fetch origin dev-kev`: it is `a14cda5`, without website-builder
commits. The relevant builder is `ba0f0f4`; `a1a0149` moved its ten built-in pages into form editors.
Created `fix/FEAT-014-restore-visual-editor` in both projects; preserved internal `bd86f6d` on
`backup/cms-before-visual-restore`. Earlier website changes remain in its working tree.

**Implemented.** Restored the original Home and nine service templates and visual-page importing.
The explicit `site-pages:restore-visual` command saves each old form draft in revision history,
increments the version and preserves the published snapshot. Public API kind follows published
data so changing the draft editor does not change the live page. History can recover either
draft format while preserving the currently published version. Repeated restoration/import skips
existing visual edits. Home's model-count/size/price metadata uses record placeholders.

The page list defaults to Drag-and-drop pages with explicit editor labels and instructions; other
form editors have a separate Content editors tab. Shared settings stay in their sidebar entry.
The misleading New page example/instructions were corrected. The website prefers published
visual blocks on the original ten routes, preserving its current content fallbacks and newer
model/workflow connections. No later CMS/model commits were reverted wholesale.

**Verification.** Full SQLite suite: 442 tests, 3,102 assertions, pass. Four new tests cover visual
importing, unchanged live form content during conversion, archived draft recovery, stale versions,
unchanged models and idempotence. All ten restored editors/private saves/publishes reached the
local website through `VisualBuilderWebsiteCheck.mjs`. Existing `CmsWebsiteCheck.mjs`: 20 pass,
including intentional FAQ clearing in the restored Faq block, image protection/alt updates and
model redirect chains. Website CMS tests: 10 pass. Both production builds and TypeScript checks,
website ESLint, targeted admin ESLint, Pint and whitespace checks pass. Every template image exists.

**Data/runtime.** Made a consistent SQLite backup before converting only the isolated review DB:
`storage/app/cms-review-before-visual-20261216-060207.sqlite`. Ten review pages now open in the
visual builder at port 8100, with the matching website on 3100. Previous drafts remain in history;
the HTTP checks restore their fixtures. Normal local/production databases were not changed.
The earlier detached-commit preview on localhost:8101 remains separate. Browser visual/staff
acceptance remains open; no push or deployment was made.

**Release.** Install/release matching website code, run the previously required migrations and
`php artisan site-pages:restore-visual` explicitly for existing installations. Importing alone
does not convert an existing form draft. Review/publish visual drafts after checking layouts.

## 2026-12-16 · Session 22 · Group CMS navigation into a hierarchy (UX-006)

**Request.** Make the sidebar more professional by grouping CMS tools into a hierarchy.

**Changed.** Added an admin-only collapsible Website CMS parent with Pages, Home Models, Blog Posts,
Media Library, Site Settings and Publishing Activity. Operations, CRM, analytics and Dev Board keep
their existing placement. Reused the sidebar/submenu and Radix disclosure components, including
keyboard activation, expanded-state semantics, active-link aria-current and icon-mode tooltips.
The CMS parent expands the icon-only sidebar; child links close the mobile drawer. Opening another
page opens the CMS subtree. Matching uses route boundaries and the most specific URL, preventing
both Blog Posts/Media Library or CRM/Analytics from appearing selected together. Site Settings keeps
its menu highlight when redirected into the page editor.

**Validation.** Both changed TSX files pass Prettier and ESLint; `npx tsc --noEmit --incremental false`
and `npm run build` pass. The new navigation module is served by Vite with 200. Authenticated checks
confirm Pages, Models, Posts, Media and Activity return 200, with the expected Settings redirect.
No new tests were added for this reversible navigation-only change. Browser discovery again
returned no browsers, so actual click/touch/visual acceptance remains pending. The existing 442-test
backend result is the prior baseline, not a rerun for this UI change. Local servers remain running.

**Scope.** No database, permission, publishing, website-source or editor changes. Work remains
uncommitted on `fix/FEAT-014-restore-visual-editor`; no push or deployment.

**Maintainer clarification.** Blog is separate from Website CMS. Moved Blog back to its own Admin
entry; the CMS hierarchy now contains Pages, Home Models, Media Library, Site Settings and Publishing
Activity. The shared media library still uses its existing /admin/blog/media URL, but selecting it
highlights Website CMS rather than the independent Blog entry. Blog post editing highlights Blog.

## 2026-12-16 · Session 23 · Make draggable blocks visual (UX-007)

**Request.** Present drag-and-drop blocks visually rather than as plain text. The subsequent request
for today's task report was treated as a status question while completing this authorized UI work.

**Changed.** Added a reusable BlockCard through Puck's supported drawerItem override. All 28 block
types have a layout thumbnail, icon, short description and grip cue. SVG illustrations distinguish
columns, headings/text, photos/video, heroes, split layouts, grids/galleries, checklists, statistics,
quotes, FAQs, buttons, spacing and closing actions. These are illustrative layouts rather than
screenshots of saved content. They require no image requests, widget mounting or animation in the
picker. Puck retains its existing draggable wrapper and insertion behavior. No stored page format,
website renderer, backend, permissions or publication behavior changed.

**Validation.** TypeScript, ESLint/Prettier on both edited TSX files, Vite production build and
whitespace checks pass. The new card module returns 200 from the running Vite server. No tests
were added for this reversible presentation-only change; the prior 442-test backend baseline was
not rerun. The browser connector was unavailable during the earlier sidebar check, so no actual
drag, keyboard or visual acceptance is claimed. Local review remains running at 8100/3100.

**Scope.** UI work remains uncommitted with the sidebar changes on the existing restoration branch.
No database changes, push or deployment.

**Visual-picker follow-up.** The maintainer repeated the request for more visual blocks. The initial
cards were still embedding Puck's default text-row markup. Replaced that markup with standalone
larger cards and labels read directly from the component configuration. Hero, image/text and gallery
previews now use real example website photos with lazy loading; other blocks keep their layout
diagrams. Previews are decorative for screen readers, photos cannot start native image dragging,
and Puck's original draggable wrapper stays in charge. TypeScript, targeted lint/format, build and
HTTP checks for the picker and preview images pass. No actual drag/visual acceptance is claimed.
Use the current editor on port 8100; the detached original-commit preview on 8101 is unchanged.

## 2026-12-16 · Session 24 · Bring main and CMS updates together on dev-kev

**Request.** Move internal work to dev-kev, merge missing main changes and our CMS updates, then
check/fix only affected CMS issues without modifying other developers' tasks. Website source is
outside this merge. Fetched internal main/dev-kev; saved `backup/dev-kev-before-cms-merge` at
`a14cda5` and `backup/cms-before-main-merge` at `fb10ef0`.

**Integration.** Fast-forwarded dev-kev to the CMS branch, then merged `origin/main` (`b49f64e`).
Resolved conflicts in routes, project overview and the three tracking documents. Project overview
was taken exactly from main; both route sets were retained. Verified all 50 incoming non-CMS feature
files are identical to origin/main, including Projects, Daily Logs, Dev Board and the CRM side panel.
Both teams' historical session/decision records and task rows were preserved. Main keeps FEAT-018,
UX-004 and D-012; colliding CMS documentation now uses FEAT-023, legacy overflow UX-008 and D-018.
Older session logs retain their original names with an explicit alias note in STATUS.md.

**Checks.** The integrated full SQLite suite passes: 485 tests / 3,479 assertions. TypeScript,
CMS-scoped ESLint/Pint and the internal production build pass. The isolated matching website build
also passes; its generated TypeScript configuration was restored exactly afterwards. No application
CMS regression has been found so far. Final HTTP check totals are recorded in the task handoff.

**CMS test isolation (BUG-026).** The shared review Home page was already published by the maintainer,
so the publication test stopped at its pristine-fixture guard before writing. Added configurable
loopback-only URLs to the four CMS HTTP scripts, with two passing guard tests that reject remote
targets/credentials. Created a fresh `cms-main-merge.sqlite` fixture database and separate servers
8102/3102, leaving the user's existing 8100/3100 review content intact. All ten visual-page
draft/publication checks pass in the isolated setup. Model/content regressions run there too.

**Scope.** No hand edits to other developers' feature files or tests. No normal database migration,
production changes or website-source edits. Incoming main migrations were applied only to the new
disposable test database. Local review servers remain available; no push or deployment.

**Final CMS results.** All 75 HTTP checks pass against the merged branch: 10 restored visual pages,
29 home-model checks, 20 earlier CMS regressions and 16 expanded content/settings checks. The fresh
database exposed a test-only assertion issue (BUG-027): source project defaults include outer
whitespace that Laravel's TrimStrings middleware normally removes. The test now compares the
entire saved structure against request-normalized text, retaining strict checks for every other
value. Restored untouched defaults in the disposable database and reran all 16 expanded checks
successfully. No CMS application regression required a production-code fix.

The final 485-test suite, two URL guard tests, TypeScript, CMS-scoped lint/style and both builds
pass. Rechecked all 50 main-owned files against origin/main after the fixes. The website working
tree remains exactly as before this task (only its pre-existing untracked preview directory).
Temporary 8102/3102 test servers are stopped at handoff; existing 8100/3100 review servers remain.

## 2026-12-10 · Session 14 · FEAT-018 Projects rebuild, phase 1

**Asked.** The maintainer said the Projects feature should centre on before and after photos, keep
daily logs on the project, and connect the pieces that hung off the project page as separate buttons.
They asked for the best approach and then "start phase 1".

**Changed.** Branch `feat/FEAT-018-project-photos-logs` from `main` at `464a156`.
- Migration `2026_12_10_000001`: `daily_log_photos` gains `project_id`, `stage`, `taken_on`,
  `uploaded_by_user_id` and `caption`, and `daily_log_id` becomes nullable. The new columns are
  backfilled from each photo's log. `projects.cover_photo_id` is added. Placeholder
  "Photos added from the project gallery." logs with nothing else filled in are deleted, and their
  photos stay on the project.
- `ProjectController`:
  - `show` is now the Overview.
  - The old show became `estimate`.
  - `index` sends the cover thumbnail, the latest log date and the photo count.
- `ProjectPhotoController`: `store` takes a stage and creates no log. A new `cover` action was added.
- `DailyLogPhotoController@update`: re-tag a photo's stage and edit its caption.
- `DailyLogController@forProject`: the project's Daily Logs tab.
- Card shapes moved onto the models (`DailyLog::toCard`, `DailyLogPhoto::toCard`).
- Front end:
  - Shared `ProjectHeader` and `ProjectTabs` in `components/projects/`, also added to the Tasks, Budget, POs and Selections pages.
  - New pages: Overview, Photos (stage sections, upload dialog, compare, viewer with re-tag, caption and cover), Daily Logs tab.
  - Projects list as a card grid.
  - Log form, card and viewer extracted to `components/daily-logs/`; the log form now uses `useForm`.
  - `lib/dates.ts`.
- `budget.tsx` and `selections.tsx` were not Prettier-clean on `main`. Only the two tab lines were added there, so they were not reformatted.

**Tested.**
- `./vendor/bin/phpunit`: 354 pass, 2240 assertions.
- `vendor/bin/pint`: it also dropped an unused `Inertia` import from `routes/web.php` that was already on `main`.
- `npx tsc --noEmit`: only BUG-011. `eslint` and `prettier --check` are clean on the changed files.
- Locally on PostgreSQL: migrate, then rollback, then migrate. All 8 photos were kept, and the one placeholder log was removed and then restored.
- The migration test calls its data steps directly. On SQLite, adding `cover_photo_id` rebuilds `projects`, and inside the test transaction that cascades away logs and photos. PostgreSQL alters the table in place.
- Playwright pass as admin and as crew. The data the browser test created was removed afterwards.

**Found.** BUG-018: a React key warning on the POs page, from an unkeyed fragment. It was already on `main`.

**IDs.** FEAT-018, BUG-018 and D-012 skip FEAT-010 to 017, BUG-013 to 017 and D-010 to 011, which the unmerged blog branch (`dev-kev`, PR #6) already uses.

**Unfinished.**
- Merge.
- Deploy: back up the database first, then `migrate --force` and `npm run build`.
- Phase 2: proposals, sub bids, change orders, schedule and time cards on the project.
- The project photo files are still orphaned when a project is deleted (ARCH-003).

**New task IDs.** FEAT-018, BUG-018.

**Recommended next task.** Merge FEAT-018, then BUG-005.

## 2026-12-11 · Session 15 · FEAT-019 Dev Board images, comments and side panel

**Asked.** Add three things to the Dev Board, following the project's conventions: task images (pick
or paste, upload with a new task or at once on an existing one, thumbnails, confirm before removing,
limits in browser and server), task comments (text and/or images, author-only delete, Ctrl+Enter,
toasts), and image/comment counts on the cards with the task form in a right-hand panel. Admin only,
scoped bindings for nested routes, new migrations only, feature tests, no commit.

**Changed.** Built in the FEAT-018 working tree (FEAT-018 was still uncommitted). At the
maintainer's request, FEAT-018 was then committed on its own branch and FEAT-019 committed on
`feat/FEAT-019-dev-board-attachments`, branched from it; files holding both tasks were split.
- Migration `2026_12_11_000001`: `dev_task_comments` and `dev_task_images` (nullable
  `dev_task_comment_id`).
- Models `DevTaskComment`, `DevTaskImage`. `DevTask::images()` (own images only), `comments()` (newest
  first), and a `deleting` hook that deletes comments and images through Eloquent, then the folder.
- `App\Support\DevTaskImageStorage`: rules, messages naming each file, and storage that removes
  written files if the request fails part-way.
- `DevTaskImageController`, `DevTaskCommentController`. `DevTaskController::store` takes `images[]`
  and runs in a transaction; `destroy` runs in a transaction; `index` loads images and comments.
- Front end: `task-form-modal.tsx` is now a `Sheet`; new `image-files.ts`, `image-thumbs.tsx`,
  `task-comments.tsx`; counts on `task-card.tsx`; the board keeps the open task's id and reads the
  task from fresh props. Panel requests pass `preserveState: true`, because Inertia's non-GET visits
  otherwise remount the page and the panel would close.

**Tested.**
- `./vendor/bin/phpunit`: 381 pass, 2448 assertions (27 new in `DevTaskAttachmentsTest`).
- `vendor/bin/pint` clean on the changed PHP. `pint --test` across the repository still lists 11 older
  files.
- `eslint` and `prettier --check` clean on the Dev Board files. `npx tsc --noEmit`: only BUG-011.
  `vite build` ok.
- Playwright on local PostgreSQL (migrated, `storage:link` run) with a temporary admin, deleted
  afterwards: 35 checks passed. The clipboard was simulated with a dispatched `ClipboardEvent`.

**Found.** STATUS said FEAT-008 was waiting for merge; it is on `main` in `557cf75`. Corrected.

**Decisions.** D-013.

**Unfinished.**
- Merge FEAT-018, then `feat/FEAT-019-dev-board-attachments`.
- Deploy: `migrate --force`, `npm run build`, check `public/storage`. PHP `upload_max_filesize` must
  be at least 10M and `post_max_size` above 25M, with matching web server body limits.
- The board loads every task's comments on each visit. Fine at today's size; load them per task if
  the board grows.

**New task IDs.** FEAT-019.

**Recommended next task.** Merge FEAT-018 and FEAT-019, then BUG-005.

**Follow-up, same session.** The maintainer asked that clicking an image open it in a popup instead of
another page. New `components/dev-board/image-viewer.tsx`, a dialog modelled on `LogPhotoViewer`, with
previous/next and the arrow keys. `ImageThumbs` thumbnails are now buttons that open it, for saved
images, pending previews and comment images. Pastes inside the viewer stay there. `eslint`,
`prettier --check` and `tsc` are clean (BUG-011 aside). Playwright: 12 checks passed.
The temporary admin from the first pass had only been soft-deleted (`User` uses `SoftDeletes`); it
was restored for this pass and then force-deleted.
Later: the maintainer saw a broken thumbnail. Image URLs came from the public disk's absolute URL
(`APP_URL` = `http://localhost`), but the app runs on `127.0.0.1:8000`; the browser checks had passed
only because they overrode `APP_URL`. `DevTaskImage::url` now returns the path part only
(`/storage/...`). `DevTaskAttachmentsTest` asserts the relative URL; 42 Dev Board tests pass.

**UX-004, same session.** The maintainer asked for the CRM pipeline's lead card to open the same way
as Dev Board tasks; asked to choose, they picked the right-hand panel (not restyling the Dev Board
cards). The panel scaffolding moved from `task-form-modal.tsx` into a shared
`components/buffalobuilt/side-panel.tsx`; `LeadFormModal` now renders inside it with its fields and
behaviour unchanged. `lead-form-modal.tsx` was not Prettier-clean on `HEAD` (2-space indent), so the
edits kept its style instead of reformatting the file. Playwright: 23 checks passed on local
PostgreSQL. The test lead was deleted through the panel, and the temporary admin was force-deleted.
New task ID: UX-004.

## 2026-12-17 · Session 25 · Phone navigation (UX-009)

**Asked.** Pulled `origin/main` (PR #6, CMS work, fast-forward to `c058785`); ran `composer install`,
the 5 pending migrations on the local PostgreSQL database, `npm install` and the suite (485 pass).
Then the maintainer asked for a better phone experience for staff who are not used to apps,
starting with the menu: the only way in was the bare panel icon, which people did not recognise.
Offered a labelled button alone or a bottom bar plus the label; the maintainer chose the bottom bar.

**Changed.** Branch `feat/UX-009-mobile-bottom-nav` from `main`.
- New `components/buffalobuilt/mobile-bottom-nav.tsx`: phone-only (below `md`) bar with Home,
  Leads, Projects (`route()` names) and More, which opens the existing mobile menu. The current
  tab follows the path, so project sub-pages keep Projects current; More is marked on any other page.
- `app-sidebar-header.tsx`: a labelled "☰ Menu" button below `md`; the panel icon stays on desktop.
  Header side padding is 16 px on phones (was 24).
- `app.css`: `--bottom-nav-offset`, 0 unless the bar is on the page below `md` (`body:has(...)`).
  `AppContent` pads the content column with it, which also shortens the full-height boards
  (`fitViewport`: CRM pipeline, Dev Board). The feedback button and its panel move up by it.
- `app-sidebar-layout.tsx` was not Prettier-clean on `main`; formatting it only re-sorted classes.

**Tested.**
- `./vendor/bin/phpunit`: 485 pass, 3479 assertions. `npx tsc --noEmit` clean.
- `eslint` and `prettier --check` clean on the changed files.
- Playwright (cached npx copy, the installed Chromium 1243) against the maintainer's running
  `composer run dev`, 48 checks at 390×844 as crew and admin and at 1280×800; screenshots checked.

**Found.** A 390 px sweep of the 24 pages in the menu: UX-010 (project tabs run off-screen with no
cue), UX-011 (lead page 171 px and Budget 3 px too wide from button rows that do not wrap), UX-012
(fields under 16 px make iPhones zoom: Budget 60, blog editor 2). Also many tap targets under 36 px
and much text under 13 px, recorded as a note under "Next recommended tasks" rather than an ID.
The Progress table's 32 Verified is right: BUG-012's row has an escaped `|` in its text, so a naive
column count misses it.

**New task IDs.** UX-009, UX-010, UX-011, UX-012.

**Follow-up, same session.** The maintainer found the header "☰ Menu" button redundant with More and asked to remove it. The header now shows only the breadcrumbs on phones (the panel icon stays hidden below `md`, desktop-only as before). Playwright rerun: 49 checks pass (the Menu-button checks were replaced by: no menu control in the phone header, More is 91×56, tapping beside the menu closes it). `eslint`, `prettier --check` and `tsc` clean.

Then, at the maintainer's request, the bar's More button was renamed Menu, since finding the menu was the original problem. Playwright: 49 checks pass with the new label.

UX-009 committed as `adf2d7c` at the maintainer's request.

**UX-010, same session.** Branch `fix/UX-010-project-tabs-on-phones` from the UX-009 branch (its row was added there). `ProjectTabs` is shared by all eight project pages, so one component changed: a tile grid below `xl`, the underlined strip from `xl`, now wrapping instead of scrolling. The first version switched at `md`; the 820 px screenshot showed the strip still hid Budget, POs and Selections beside the open sidebar, so the switch moved to `xl` and the scope note was added to the row. `./vendor/bin/phpunit` 485 pass; `tsc`, `eslint`, `prettier --check` clean. Playwright 110 of 112: the two failures are UX-011 (Budget 3 px) and BUG-018 (key warning, confirmed to come only from the POs page).

UX-010 committed as `7b7c1fd`.

**UX-011, same session.** Branch `fix/UX-011-button-rows-wrap` from the UX-010 branch. Lead page activity buttons: 2×2 grid on phones, wrapping row from `sm`. Budget header: both rows wrap. Line edits only; both files were off Prettier on `main`. `./vendor/bin/phpunit` 485 pass; `tsc` and `eslint` clean. The sweep script still clicked the panel icon to open the menu, which UX-009 hid on phones; it now taps the bar's Menu button. Swept 34 page visits at 390 px (0 px overflow everywhere) and 360 px: only Website Settings, 28 px, from the site-content editor header and SEO fields, recorded as UX-013 and left to the CMS owner (FEAT-022 in progress).

**New task IDs (UX-011).** UX-013.

UX-011 committed as `b38bfe4`.

**UX-012, same session.** Branch `fix/UX-012-no-zoom-on-fields` from the UX-011 branch. The shared `ui/input` already used 16 px on phones; the misses had their own classes (Budget inline fields, `ui/textarea`). Chose one unlayered `app.css` rule below `md` over editing 140+ fields, so future fields are covered too. Measured field font sizes before and after on 8 pages: phones 0 under 16 px at 390 and 360 px; 1280 px JSON identical to before. `./vendor/bin/phpunit` 485 pass; full sweep 0 zoom fields.

**Local data touched.** Budget fields save on change, so the clipping check's sample typing saved the note "Check with framer" on budget line 1 (project 1, Design Fees). Its money columns were untouched; the note was set back to null. Future checks must not type into autosaving fields. Separately, project 7 gained 91 budget lines at 09:49 the same day; no script here opened project 7 or pressed Generate (the page only generates on that button), so they were left alone and reported to the maintainer.

UX-012 committed as `d24cde0`.

**UX-014, same session.** The maintainer reported that the drag-and-drop page editor stays light in dark mode and that Save draft's label is invisible. Cause: Puck's stylesheet has light tokens only (`@layer puck-tokens { :root }`, no hard-coded colours elsewhere), while our shadcn header buttons follow `html.dark`; the disabled outline button in dark tokens on Puck's white header measured 1.04:1. Fix: one unlayered `.dark { --puck-color-* }` block in `app.css` mapped to the app palette. Branch `fix/UX-014-editor-dark-mode` from the UX-012 branch. Local data had only the Website Settings content page, so a temporary unpublished builder page `/ux014-dark-mode-check` was created for the checks and deleted afterwards (no `cms_revisions` or `site_refreshes` rows written). Puck copies `html.dark` into its preview iframe (as before this change), but the site root paints `bg-site-background`, so the preview looks the same; only Puck's drop-zone outline differs. A one-off React "Invalid hook call" error appeared on the first dark run only, did not recur in five later runs, and is put down to Vite re-optimising after the CSS edit. `./vendor/bin/phpunit` 485 pass; Playwright 20 of 20.

**Found.** BUG-028: the editor page is 36 px taller than the window (Revision history bar above an `h-dvh` editor), present since `bd86f6d`; left for the CMS owner.

**New task IDs (UX-014).** UX-014, BUG-028.

**Unfinished.** Check UX-009 to UX-012 on a real phone (UX-012 on an iPhone) and UX-014 in the browser, commit UX-014, merge. Then UX-013 and BUG-028 with the CMS owner.
