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
