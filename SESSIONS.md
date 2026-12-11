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
