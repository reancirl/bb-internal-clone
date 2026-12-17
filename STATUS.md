# Project Status — BuffaloBuilt Internal

**Last updated:** 2026-12-17 (Session 25, phone navigation UX-009) · **Baseline commits:** `c058785` (main after PR #6)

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
| 104 | 47 | 7 | 16 | 32 | 2 | 0 |

By priority (not yet 🔵 Verified): **Critical 0** · **High 8** · **Medium 34** · **Low 30**

## Current task

🟢 **UX-014 page editor dark mode** (2026-12-17, branch `fix/UX-014-editor-dark-mode` from the UX-012 branch). Reported by the maintainer: the drag-and-drop editor stayed light in dark mode and Save draft was unreadable. Puck's colour tokens now follow the app's dark palette; light mode and the website preview are unchanged. Found BUG-028 (editor 36 px taller than the window). Not committed yet.

🟢 **UX-012 no zoom on fields** (2026-12-17, branch `fix/UX-012-no-zoom-on-fields` from the UX-011 branch). iPhones no longer zoom when a field is tapped: one phone-only rule gives every typing field 16 px text; desktop sizes are unchanged. Suite and Playwright pass. Committed as `d24cde0`.

🟢 **UX-011 button rows** (2026-12-17, branch `fix/UX-011-button-rows-wrap` from the UX-010 branch). The lead page and Budget no longer widen on phones: their button rows wrap, and the lead activity buttons are 2×2. A full 34-page sweep shows no sideways scroll at 390 px; at 360 px only Website Settings does (new UX-013). Committed as `b38bfe4`.

🟢 **UX-010 project tabs** (2026-12-17, branch `fix/UX-010-project-tabs-on-phones` from the UX-009 branch). The project tab strip hid its last tabs off-screen on phones, and on tablets and small laptops too. Below 1280 px it is now a grid of large tiles with every section visible; wider screens keep the strip, which wraps instead of hiding tabs. Suite, TypeScript, lint and Playwright pass (2 failures belong to UX-011 and BUG-018). Committed as `7b7c1fd`.

🟢 **UX-009 phone navigation** (2026-12-17, branch `feat/UX-009-mobile-bottom-nav` from `main` at `c058785`). The maintainer's direction: make the system easier on phones for staff who are not used to apps, starting with finding the menu. Phones now get a bottom bar (Home, Leads, Projects, Menu), and its Menu button is the only menu control on phones (a header Menu button was tried and removed as a duplicate; the bar button, first labelled More, was renamed Menu); desktop is unchanged. Suite, TypeScript, lint and 49 Playwright checks pass; a check on a real phone by the maintainer is left. Committed as `adf2d7c`. The same phone sweep found UX-010 (hidden project tabs), UX-011 (two button rows widen their pages) and UX-012 (small fields make iPhones zoom). Not committed yet.

🟡 **CMS integration on dev-kev** — brought the CMS branch onto dev-kev and merged origin/main. All 50 incoming non-CMS feature files are preserved exactly from main; shared routes include both sets of features. Full SQLite suite: 485 tests / 3,479 assertions; TypeScript, CMS lint/style and the integrated frontend build pass. All 75 CMS HTTP checks pass using fresh 8102/3102 servers; user-published review content is preserved. Two test-only issues were fixed: server isolation and expected request whitespace normalization. Website source and normal database untouched. Incoming main requires its usual migrations when deployed. No push or deployment.

**Merge tracking note (2026-12-16):** main retains FEAT-018 for project photos/logs, UX-004 for the CRM side panel and D-012 for project-photo ownership. The colliding CMS content-editor task is now FEAT-023, its legacy overflow record UX-008, and the page-builder decision D-018. Historical session logs retain their original IDs and dates. Incoming main task rows and both histories are preserved.

🟡 **UX-007 visual block picker** — all 28 draggable blocks now have larger standalone cards, layout illustrations or real example photos, distinct icons, descriptions and grip cues through Puck’s supported drawerItem override. Existing drag wrappers and page data are unchanged. TypeScript, ESLint/Prettier, production build and local module check pass. Ready for local review; browser interaction/visual acceptance remains open.

🟡 **UX-006 CMS navigation** — grouped all CMS tools under a collapsible Website CMS parent, including the shared media library. Blog stays separate under Admin, as requested. Active items use the most specific route; Site Settings stays selected in its redirected editor. Clicking the parent in icon mode expands the sidebar, and submenu links close the mobile drawer. TypeScript, lint/format, production build and HTTP route/module checks pass. Browser discovery returned no browsers, so visual acceptance remains open. No database changes, commit, push or deployment for this navigation update.

🟡 **FEAT-014 visual restoration** — the maintainer chose the earlier drag-and-drop approach while retaining home models, approvals and bug fixes. Restored Home and nine service templates from `ba0f0f4`; the page list now opens on a clearly labelled Drag-and-drop pages tab, with other content editors separate. Conversion archives old form drafts and keeps published content unchanged until a visual draft is published. History handles both draft formats. The matching website renders published visual blocks on those ten routes and keeps current fallbacks/model bindings. Full backend suite: 442 tests / 3,102 assertions; all ten editor/private-draft/publication HTTP checks pass; both builds, TypeScript and lint pass. Review DB backed up before conversion; normal local data unchanged. Working branch: `fix/FEAT-014-restore-visual-editor`; backup: `backup/cms-before-visual-restore` at `bd86f6d`. No push or deployment. See `CMS-COVERAGE.md` and D-017. Responsive and staff acceptance remain open.

🟡 **FEAT-021 / FEAT-022** — completed the saved CMS workflow and expanded editing work locally. Home models now save private drafts, require review/publication by any admin (including the submitter), keep revisions and reject stale saves. Pages also have history/version protection; CMS Activity records delivery/retry status. Coverage is now 45 page editors plus Website Settings, with galleries, community/location profiles, completed-project content, model-page wording, map data and shared navigation/contact settings connected. Full backend suite: 438 tests / 2,944 assertions; website CMS tests: 10; HTTP checks: 65; source parity: 46 definitions. Both builds and TypeScript checks, website ESLint and targeted admin lint/style pass. Visual and staff acceptance remain open because browser discovery returned no browsers. No normal local database changes, commit, merge, push or deployment. See `CMS-COVERAGE.md`. Internal baseline model/fix commits are now `ad09164` and `8549172`; the new workflow and website changes remain local.

🟡 **FEAT-020** (home models and Cornerstone lot counts as admin records), continued from Claude's
unfinished local changes on `feat/FEAT-014-page-builder` in both repositories. Acceptance: one model
record supplies every active model listing, price, figure and detail page; admin edits refresh the
website; hidden models remain reachable directly; failures use the built-in catalogue; existing
page layouts are retained. The admin/API scaffold existed but website consumers were not connected.
The local integration is now implemented, including all six detailed model pages, collections,
comparison, pricing, budget estimator, map, sitemap and builder figures. Backend and HTTP checks
are recorded in `HOME-MODELS-HANDOFF.md`. Visual desktop/tablet/mobile checks remain open because
the browser connection was unavailable. No normal local database, production deployment, commit or
push was made. The earlier `FEAT-019` labels in the unfinished code were changed to `FEAT-020`:
`origin/main` already uses FEAT-019 for Dev Board attachments. Earlier session notes below describe
the prior handoff state; internal page/content code is already committed as `ba0f0f4` and `a1a0149`.

🟡 **FEAT-014** (website page builder) on branch `feat/FEAT-014-page-builder`, cut from `dev-kev`.
Both halves are built and were tested together locally, uncommitted in both repositories (the
maintainer asked not to commit yet). Internal: Puck editor at `/admin/site-pages`, drafts and
publishing, the `/api/pages` and `/api/page?path=` feed, a refresh call to the website on publish
(D-012), and `php artisan site-pages:import`, which loads the nine service pages and the home page
as drafts. Website (`bb_website_revamp`, branch `feat/FEAT-014-page-builder`): matching blocks,
`/api/revalidate`, and the nine service pages and the home page read the feed and fall back to their
built-in version. 2026-12-11: screenshot comparison found the builder copies of those ten pages drift
from the hand-written designs on phone and tablet; the maintainer asked not to change the design, so
all ten are unpublished locally and the website shows its own pages. Added the same day at the maintainer's request: Elementor-style sections with columns and eleven
widgets, a catch-all route so new pages show on the website, and refusal of addresses the website
already uses. The image picker browser check passed on 2026-12-14 (it found BUG-018, now fixed). Left: commit in
both repositories.

🟡 **FEAT-023** (content editing with the design locked) on the same branch, same day: the maintainer
chose it for the website's existing pages. Phase 1 covers `/cornerstone-estates`, `/build-a-home`,
`/gallery` and `/who-is-jesus`; phase 2 (same day) adds `/about`, `/about/team`, `/about/careers`,
`/how-it-works`, `/services`, `/learn`, `/learn/costs-pricing`, `/learn/design-inspiration` and
`/learn/home-buying`; phase 3 (same day) adds the remaining 15 hand-written pages, 28 in all, each
checked against the original design at 1440, 768 and 390 px. `/start-your-build` is not included: the
website redirects it to the home page. Phase 4 (2026-12-14) moves the home page and the nine service
pages from the page builder to content editing, 38 pages in all; the page builder now only makes new
pages. Left: commit both repositories, by the maintainer.

Before this: **FEAT-010** (blog CMS and feed for the static site), with **FEAT-015** (old post addresses
redirect), **FEAT-016** (alt text prompts), and **FEAT-017** (WebP images), is 🔵 Verified on branch
`dev-kev`, waiting for review and merge. **UX-008** and **UX-005** (phone-width overflow) are on the same branch. **Blog/CMS bug fixes 2026-12-10 (committed on `dev-kev` as `a14cda5`):**
BUG-013 (phone photos crashed uploads), BUG-014 (PHP upload limits), BUG-016, and BUG-017 are 🔵 Verified;
BUG-015 (picker reaches older images) is 🟢 Fixed. Before deploying, raise PHP's upload limits (see BUG-014). Its deploy must run `composer install`, `npm run build`, and
`php artisan migrate` (then `php artisan blog:media-webp` only if images were uploaded before
FEAT-017); `STATIC_SITE_URL` and `STATIC_SITE_DEPLOY_HOOK` stay empty until the static
site (FEAT-011) exists. FEAT-011 to FEAT-014 are the planned next phases (D-010). **UX-003**
(Projects back in the sidebar) was merged in `464a156` (PR #5); its browser check is still open.
**FEAT-008** (admin Dev Board) was merged in `557cf75`. **FEAT-006** (Qualified and Proposal Sent split into Our turn / Their turn /
Ghosted) and **FEAT-007** (assign a lead from its card) were merged in `762e0ae` and deployed on
2026-12-05. **FEAT-005** (custom pipeline columns, `37d8197`) went to `main` without a row;
it is recorded now. **FEAT-004** (in-app bug report widget relaying to Planora) is 🔵 Verified and merged to
`main`; after it deploys, set `PLANORA_API_URL` + `INTAKE_KEY` in the server `.env`. Planora's
auto-accept stays off, so reports wait under Feedback → Pending. **FEAT-003** (HubSpot lead intake) is 🔵 Verified and is on `main`. **FEAT-002** (Cornerstone lead funnel) is 🔵 Verified. **FEAT-001** (SMS lead alerts) sends through RingCentral. The maintainer asked to ship it on 2026-11-19.

## Next recommended tasks

- **Phone usability (maintainer's direction, 2026-12-17)** — check UX-009 to UX-012 on a real phone (UX-012 needs an iPhone) and merge them, then UX-013 and BUG-028 with the CMS owner; UX-014 also touches the CMS editor, so show it to them before merging. A 390 px sweep of every page in the menu also counted many tap targets under 36 px (most on the CRM pipeline, Budget, Daily Logs and Tasks) and much text under 13 px on the dashboards; size those per page as each is worked on.

0. **Accept and release FEAT-021 / FEAT-022 and CMS fixes** — finish admin-screen and responsive visual checks, review both repositories, run the publishing/redirect migrations, import missing content editors and release together. See `CMS-COVERAGE.md`; live deployment is unverified.

1. **Review FEAT-020 locally** — finish the visual checks in `HOME-MODELS-HANDOFF.md`, review the
   accumulated changes in both repositories, then merge/deploy together. Internal model code is
   committed as `ad09164`; the website and subsequent fixes are still local. Bootstrap requires the home-model migration
   and `php artisan home-models:import`; matching refresh secrets and a queue worker are required.

2. **Finish FEAT-014 and FEAT-023** — the maintainer's current direction (2026-12-11): the image picker
   check, the review of the 28 content pages and phase 4 (home and service pages, 38 in all) are done
   (2026-12-14); left: the maintainer commits both repositories. Merge FEAT-010 (`dev-kev`) first or with
   it. Deploy needs `php artisan migrate`, `php artisan site-pages:import`, `STATIC_SITE_URL` and
   `STATIC_SITE_REVALIDATE_SECRET` here, and `INTERNAL_API_URL` and `SITE_REVALIDATE_SECRET` (the same
   secret) on the website.
3. **Merge FEAT-010, then FEAT-011** in the existing Next.js site (`bb_website_revamp`). It must build its redirects from
   `/api/blog/redirects` and render the page-level SEO tags (title, description, canonical, Open
   Graph, Article JSON-LD, sitemap).
4. **BUG-005** — every 403, 404, and expired session currently shows a raw Laravel error page inside
   Inertia's modal. Widest user-visible effect of anything left.
5. **BUG-002 · BUG-004** — independent, each roughly an hour.
6. **PERF-001** — now safe to rewrite the report query in SQL, since CI runs on PostgreSQL.
7. **TEST-001** then **REF-001** — the API must be tested before it is refactored.
8. **ARCH-001 · ARCH-002** — unblocked by BUG-001; fold the repeated numbering and status-machine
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
| BUG-011 | Low | Leads | `convert.tsx:228` reads `errors.contract_price_cents`, which is not a key of `ConvertForm`; the field's validation error never renders | Use `contract_price`, the actual form key | — | 🟢 Fixed 2026-12-16 · validation error key corrected; TypeScript and full PHP suite pass; visual check pending | — |
| DX-003 | Low | Tests | Inertia's test helper looks for pages in `resources/js/Pages` by default; this repo uses `resources/js/pages`, so 17 `assertInertia` tests pass on Windows/macOS (case-insensitive) and fail on Linux | Publish `config/inertia.php` pointing both `page_paths` at `js/pages` | — | 🔵 Verified 2026-11-09 · `./vendor/bin/phpunit` 281 pass on Linux (264 before) | — |
| FEAT-001 | Medium | Notifications | Admins only hear about new leads by email; the maintainer wants a text message on their phone for every lead | `users.phone` + `users.sms_notifications` (off by default); `SmsChannel` on `LeadReceived`; `SmsSender` with `log` (default) and `ringcentral` drivers chosen by `SMS_DRIVER`; profile fields and a throttled "Send test text" button. *2026-11-19: textbee replaced by RingCentral (D-007).* | — | 🟢 Fixed 2026-11-09 · provider swapped 2026-11-19 · `82bbf26` · maintainer asked to ship 2026-11-19 | — |
| FEAT-002 | Medium | Leads | Spec-home sales need their own board so those leads can be moved off the main pipeline | `leads.funnel` (`general` default, `cornerstone`); same stages; pipeline, analytics, and both dashboards filter by funnel; move keeps the stage. Column drop target follows the pointer, including the column title | — | 🔵 Verified 2026-11-12 · `a13d36c` · `./vendor/bin/phpunit` 298 pass · browser pass on `/admin/leads` | — |
| FEAT-003 | Medium | Leads | Google Ads and Meta leads are created in HubSpot, and this CRM needs them on the sales board. *2026-11-16: Make was dropped; HubSpot posts the contact-created event itself.* | `POST /api/webhooks/hubspot` verifies the v3 signature, reads the contact, stores `google_ads`, `meta_ads`, or `hubspot`. The HubSpot contact id is the idempotency key | — | 🔵 Verified 2026-11-16 · on `main` · `./vendor/bin/phpunit` 303 pass on the feature branch | — |
| FEAT-004 | Medium | Feedback | Staff have no way to report a bug from inside the app; SS LawnOps already files reports with Planora from a floating widget | Port the LawnOps widget: floating flag button on every page (login included) → `POST /api/bug-report` → `PlanoraFeedbackRelay` forwards JSON or multipart (≤5 screenshots, 5 MB each) to `PLANORA_API_URL/api/v1/intake/INTAKE_KEY/feedback`; Planora's status and errors pass through; `throttle:api-bug-report` 10 per 10 min per IP. Relay only (D-008) | — | 🔵 Verified 2026-11-26 · browser pass: a report sent from the local widget arrived in Planora's Feedback queue (Pending) · `./vendor/bin/phpunit` 301 pass (10 in `BugReportRelayTest`) · `npm run lint` and `vite build` clean · 2026-11-26 intake key set in local `.env`; a title-less report through local `/api/bug-report` came back as Planora's 422 (a bad key gives 404), so the live path works without creating a card · server `.env` still to be set after deploy | — |
| BUG-012 | Low | Dashboard | `dashboard.tsx:403-404` reads `lead.submitted_at`, which the `Lead` TS type does not declare, so `tsc --noEmit` fails (the model and props do carry it) | Add `submitted_at: string \| null` to the `Lead` type | — | 🔵 Verified 2026-12-05 · fixed with FEAT-006, which reads the field · `npx tsc --noEmit` reports only BUG-011 | — |
| BUG-013 | High | Blog | Uploading an ordinary 24 MP phone photo to the media library crashed with "Allowed memory size of 134217728 bytes exhausted": each upload was decoded twice at full size (about 96 MB each) under PHP's default 128 MB. Found in a review of the blog CMS | Decode once, shrink before rotating (`autoOrientation: false` then `orient()`), thumbnail from the shrunk copy, raise `memory_limit` to 512 MB for processing only, refuse images over 50 MP with a message; check every file before storing any | `app/Support/BlogMediaStorage.php`, `app/Http/Controllers/BlogMediaController.php` | 🔵 Verified 2026-12-10 · `dev-kev` · `BlogCmsFixesTest` (24 MP upload under 128M; 54 MP refused and nothing half-uploaded) · measured: 24 MP peak 148 MB, 48 MP 246 MB · headless Chrome on the local server (128M): the 24 MP photo uploaded | — |
| BUG-014 | Medium | Blog | The media library promised 15 MB per image, but PHP's own limits (here 2 MB per file, 8 MB per request) decide first: a bigger file failed as "The files.0 failed to upload.", and an upload over the request total never reached the app, so Inertia showed a raw error page. Found in a review of the blog CMS | `BlogMediaStorage::limits()` reads `upload_max_filesize`, `post_max_size`, `max_file_uploads`; the pages with an upload button share them as `uploadLimits`; the button checks count, each file, and the total before sending and names the file; server messages name the limit. Production should still raise PHP's limits (e.g. `upload_max_filesize=16M`, `post_max_size=160M`, nginx `client_max_body_size 160m`) so 15 MB photos fit | `app/Support/BlogMediaStorage.php`, `app/Http/Controllers/BlogMediaController.php`, `app/Http/Controllers/BlogPostController.php`, `resources/js/components/blog/media-upload-button.tsx`, `resources/js/types/blog.ts` | 🔵 Verified 2026-12-10 · `dev-kev` · `BlogCmsFixesTest::test_upload_limits_follow_the_servers_php_settings` · headless Chrome: a 5.9 MB file toasts `"over2mb.jpg" is 5.9 MB; the limit is 2 MB per image.` | — |
| BUG-015 | Medium | Blog | The editor's image picker loaded only the 60 newest images, so older ones could never be chosen as a cover or inserted. Found in a review of the blog CMS | The picker shows "Show more (N older images)" and reloads `media` with a validated `media_limit` (steps of 60, max 2000); `mediaTotal` gives the count | `app/Http/Controllers/BlogPostController.php`, `resources/js/components/blog/media-picker-dialog.tsx`, `resources/js/pages/admin/blog/edit.tsx` | 🟢 Fixed 2026-12-10 · `dev-kev` · `BlogCmsFixesTest::test_the_picker_reaches_older_images_in_steps` (60 of 65, then all 65 including the oldest; bad `media_limit` rejected) · button not clicked in a browser yet (the local library has fewer than 60 images) | — |
| BUG-016 | Low | Blog | Category names were unique only case-sensitively on PostgreSQL, so "Decks" and "decks" could both exist. Found in a review of the blog CMS | Case-insensitive uniqueness check (`LOWER(name)`) on create and rename; renaming a category to a different case of its own name still works | `app/Http/Controllers/BlogCategoryController.php` | 🔵 Verified 2026-12-10 · `dev-kev` · `BlogCmsFixesTest::test_category_names_are_unique_ignoring_case` on SQLite and PostgreSQL 17 | — |
| BUG-017 | Low | Blog | The admin post list did not validate its `page` query parameter (project rule: validate every query parameter). Found in a review of the blog CMS | `page` validated as an integer ≥ 1 | `app/Http/Controllers/BlogPostController.php` | 🔵 Verified 2026-12-10 · `dev-kev` · `BlogCmsFixesTest::test_the_post_list_validates_its_page_number` | — |
| BUG-019 | Low | Website | `npx eslint src` in `bb_website_revamp` fails with 3 errors in files no recent task touched: setState called directly in an effect (`cornerstone-location-map.tsx:212`, `site-header.tsx:34`) and a ref read during render (`zoom-pane.tsx:155`). Found while checking FEAT-023 phase 4 | Move the state updates out of the effects and read the ref in an effect or handler, then keep `eslint src` clean in CI | `src/components/cornerstone-location-map.tsx`, `src/components/site-header.tsx`, `src/components/zoom-pane.tsx` (website) | 🟢 Fixed 2026-12-16 · header modal-event handling and zoom pinch state corrected; website-wide ESLint and build pass; visual check pending | — |
| BUG-018 | Low | Purchase orders | Each PO row in `purchase-orders.tsx:292` is wrapped in a fragment with no key (the key sits on the inner `<tr>`), so React logs "Each child in a list should have a unique key" on every visit. Found during the FEAT-018 browser check | Replace `<>` with `<Fragment key={po.id}>` | — | 🔴 Pending | — |
| BUG-020 | High | Media | Images used only by website pages could be deleted | Check draft and published page snapshots before deleting shared media | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-021 | Medium | Page content | Empty text and lists restored the original website content | Respect intentional empty strings/arrays; reserve fallback for missing or malformed values; keep explicit Use original | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-022 | Medium | Media | Library alt-text changes did not refresh published website pages | Find all published pages using the image and refresh paths/site-pages tag in batches of at most 20 | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-023 | Medium | Home models | Renaming a model broke its previous web addresses | Store reserved address history against the model; feed current targets; issue permanent website redirects; support reclaim and deletion | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-024 | Medium | Website SEO | New published builder pages were absent from the sitemap | Read published builder-page feed with site-pages cache tag; include valid unique paths and remove unpublished entries | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-025 | Medium | Home models | Static descriptions, metadata and FAQs could contradict edited model specifications | Use record-derived factual metadata/FAQs; refresh unchanged imported descriptions and guard garage claims in detail-page copy | — | 🟢 Fixed 2026-12-15 · 427 backend tests pass; website regression 10 pass; 20 local CMS HTTP checks pass; both builds pass; visual acceptance pending · see CMS-COVERAGE.md | — |
| BUG-026 | Medium | CMS test isolation | HTTP integration checks used fixed shared review-server addresses, preventing safe reruns after staff publish review pages | Configurable loopback-only test server URLs, isolated merge-check database/website and URL guard tests | — | 🔵 Verified 2026-12-16 · 2 guard tests and 75 CMS HTTP checks pass on isolated 8102/3102 servers; 485 backend tests and both builds pass | — |
| BUG-027 | Low | CMS test assertions | Fresh project defaults contain outer whitespace that Laravel trims on submission, producing a false publication failure | Compare the complete saved structure against request-normalized text, preserving all non-whitespace checks | — | 🔵 Verified 2026-12-16 · fresh project defaults explicitly restored; all 16 expanded CMS HTTP checks pass; 485 backend tests remain passing | — |
| FEAT-005 | Medium | Leads | The pipeline's seven stages were fixed in code; the sales team wants to shape its own columns. *2026-12-05: shipped in `37d8197` on 2026-12-01 without a row; recorded retroactively.* | `lead_stages` per funnel, seeded from `Lead::STATUSES` (`legacy_key`), each with a label, color, and Open/Won/Lost reporting status; add, rename, recolor, reorder, archive (leads move to a chosen column, with an activity), and restore; one intake column per funnel; website and HubSpot intake land in it; all writes take `LeadStage::lockConfiguration()` | — | 🟢 Fixed 2026-12-01 · `37d8197` · 4 cases in `LeadPipelineTest` · `./vendor/bin/phpunit` 323 pass on 2026-12-05 · no browser pass recorded | — |
| FEAT-006 | Medium | Leads | Qualified and Proposal Sent mix leads that are waiting on us with leads waiting on the client, and nothing shows how long a lead has gone without contact | `leads.turn` (`ours` default, `theirs`, `ghosted`), `leads.last_contacted_at`, `lead_stages.tracks_turns` (on for Qualified and Proposal Sent, switchable per column). A tracked column shows Our turn in collapsible boxes by time since contact (Today, 1–7 days, Over 1–8 weeks), Their turn, and a collapsible Ghosted section | FEAT-005 | 🔵 Verified 2026-12-05 · `feat/FEAT-006-lead-turns-and-assign` · `./vendor/bin/phpunit` 323 pass (4 new cases) · local PostgreSQL migration applied · browser pass on `/admin/leads` | — |
| FEAT-007 | Medium | Leads | Assigning a lead means opening the edit form | The assignee line on each card is a dropdown (Unassigned + every user); the change applies at once, rolls back on error, and logs an activity | — | 🔵 Verified 2026-12-05 · same branch as FEAT-006 · `test_lead_can_be_assigned_and_unassigned_from_the_board` · browser pass on `/admin/leads` | — |
| FEAT-008 | Medium | Dev board | The team has no board for development work; it asked for a kanban with To Do, In Progress, For Testing, and Done. *2026-12-09: scope widened before merge: admins can add columns too, then reorder and recolor them like the CRM pipeline; a dragged column moves like a dragged card (lifted, tilted copy follows the pointer, the original fades, the target column is outlined) and lands in its new place the moment it is dropped, with no snap-back; the "Columns reordered." toast shows at drop time instead of after the server answers.* | `dev_board_columns` (label, color, position, `marks_done`; seeded To Do, In Progress, For Testing, Done with the colors they had) and `dev_tasks` (title, description, column, priority, assignee, creator, due date, `completed_at`); an admin-only `/admin/dev-board` page in the sidebar: drag between columns, create/edit/delete tasks in a dialog, assign from the card, search and assignee filter. Columns: add at a chosen position, rename, recolor from the CRM palette (moved to `lib/column-colors.ts`), reorder by the grip handle or Move left / Move right, delete when empty (one always remains). Entering a `marks_done` column stamps `completed_at`; leaving it clears it | — | 🔵 Verified 2026-12-09 · `feat/FEAT-008-dev-board` · `./vendor/bin/phpunit` 338 pass (15 in `DevBoardTest`) · browser pass on `/admin/dev-board` (tasks; add / rename / delete a column; recolor; reorder by menu and by drag) and the CRM color dialog | — |
| FEAT-009 | Low | Leads | On the CRM pipeline a dragged column slid its neighbours aside, unlike a dragged lead card; the maintainer asked for the same animation as the cards | Columns use `useDraggable` + `useDroppable` instead of `useSortable`: the column fades (as a dragged lead does), a `ColumnPreview` copy follows the pointer in the `DragOverlay`, and the column under the pointer gets the drop outline. Won/Lost/colored tints moved into `columnSurface()` so the column and its preview match. *2026-12-09: a dropped column snapped back to its old place and jumped once the server answered; the new order now shows at once (`pendingOrder`, rolled back on error) and the column copy has no drop animation. Later the same day: the "Columns reordered." toast moved from a server flash to the client so it shows at drop time.* | FEAT-005 | 🔵 Verified 2026-12-09 · `feat/FEAT-008-dev-board` · `./vendor/bin/phpunit` 338 pass · browser pass on `/admin/leads`: lead drag unchanged, column drag outlined the column under the pointer and saved the new order; with the reorder request held 2 s, the new order was on screen 50 ms after the drop (local order restored afterwards); with the same 2 s hold, one toast showed 50 ms after the drop and none was added after the response | — |
| UX-003 | Low | Navigation | Projects had been hidden from the sidebar (commented out with other modules), so reaching `/projects` meant typing the URL | Restore the Projects item in the Operations group, visible to both roles (everyone may view projects; only admins see "New project") | — | 🔵 Verified 2026-12-10 · `dev-kev`, merged in `464a156` · `./vendor/bin/phpunit` 338 pass · `eslint` + `prettier --check` clean on `app-sidebar.tsx` · browser 2026-12-10 (FEAT-018 check): Projects shows in the sidebar for admin and crew | — |
| FEAT-010 | Medium | Blog | The company wants a blog on its website, written by admins in this app; the static site (FEAT-011) will read it | Admin Blog section: posts (TipTap rich text, sanitized server-side), categories, tags, cover image, SEO fields, draft/publish, preview; media library (resized JPEG renditions, alt text, served publicly by uuid); public JSON feed `/api/blog/*` (published only, throttled) and RSS `/blog/feed.xml`; queued `RebuildStaticSite` calls `STATIC_SITE_DEPLOY_HOOK` when shown content changes (D-010) | — | 🔵 Verified 2026-12-10 · `dev-kev` · `./vendor/bin/phpunit` 360 pass on SQLite and on PostgreSQL 17 (22 in `BlogTest` + `BlogFeedTest`) · `npx tsc --noEmit` only BUG-011 · `eslint` + `prettier --check` clean on the new files · `vite build` · headless Chrome pass on the local server: category added, image uploaded with alt text, post written with toolbar + inline image + cover + category + tags, published, updated, previewed, empty-body publish refused, editor at 390 px wide; no console errors | — |
| UX-008 | Low | Layout | On phone widths, pages with wide tables widen the whole page instead of scrolling the table inside its card: at 390 px, `/projects` overflows by 412 px, `/trade-partners` by 790 px, `/admin/blog` by 520 px. Found during the FEAT-010 browser pass; the tables already sit in `overflow-x-auto` | `AppContent` now gives the sidebar layout's content column `min-w-0`, so table cards scroll on their own instead of widening the page | `resources/js/components/app-content.tsx` | 🔵 Verified 2026-12-10 · `dev-kev` · headless Chrome at 390 px over all 27 app pages: page-level overflow 0 px everywhere (tables scroll inside their cards); screenshots checked · `./vendor/bin/phpunit` 360 pass · `npx tsc --noEmit` only BUG-011 · `eslint` + `prettier --check` clean | — |
| UX-005 | Low | Layout | Header button rows that do not wrap widened two pages on phones: at 390 px the project page's Selections/Logs/Photos/Tasks/Budget/POs row overflowed by 270 px, and the Proposals project picker + New Proposal by 4 px. Found while verifying UX-008 | The rows now use `flex-wrap` | `resources/js/pages/projects/show.tsx`, `resources/js/pages/admin/proposals/index.tsx` | 🔵 Verified 2026-12-10 · `dev-kev` · same 390 px headless Chrome sweep as UX-008: both pages 0 px, buttons wrap onto rows (screenshot checked) · `./vendor/bin/phpunit` 360 pass | — |
| UX-006 | Low | CMS navigation | CMS tools are scattered among unrelated admin links, making their relationships unclear | Admin-only collapsible Website CMS menu with Pages, Home Models, Media Library, Site Settings and Publishing Activity, with Blog separate under Admin; correct active-item and icon/mobile behavior | FEAT-014 | 🟡 In Progress 2026-12-16 · implementation complete locally; TypeScript, targeted ESLint/Prettier, Vite build and six route/module HTTP checks pass; browser unavailable, visual acceptance pending | — |
| UX-007 | Low | Page builder | Draggable blocks appear mainly as text labels and are difficult to recognize visually | Larger layout/photo preview cards, per-block icons, descriptions and grip indicators for all 28 block types; retain Puck drag behavior | FEAT-014 | 🟡 In Progress 2026-12-16 · implemented locally; TypeScript, targeted lint/format, Vite build and module HTTP check pass; actual drag/visual acceptance pending | — |
| FEAT-011 | Medium | Website | The public website must be a static site that shows the blog | Astro site in its own repository: Home, About, Services, Contact, `/blog`, `/blog/[slug]`, built from the FEAT-010 feed; rebuilt by the deploy hook; Astro so the FEAT-014 blocks can be shared React components | FEAT-010 | 🔴 Pending · 2026-12-11 scope note: the website already exists as a Next.js 16 site in its own repository (`bb_website_revamp`, buffalobuiltllc.com, incremental regeneration on nginx). FEAT-011 becomes adding `/blog` and `/blog/[slug]` to that site from the FEAT-010 feed, with its redirects and SEO tags; no new Astro site | — |
| FEAT-012 | Medium | Leads | A static site cannot hold the `leads:create` token: it would be readable in the browser | Public contact-form endpoint with a honeypot, a strict per-IP limit, and Cloudflare Turnstile, creating the lead through the same path as website intake | FEAT-011 | 🔴 Pending | — |
| FEAT-013 | Low | Blog | The maintainer wants AI to suggest topics and draft posts later | Admin-triggered and scheduled drafts through the Claude API (PHP SDK, structured outputs), grounded in a brand brief; always saved as drafts for review, never auto-published | FEAT-010 | 🔴 Pending | — |
| FEAT-014 | Low | Website | Elementor-style editing of website pages, later | Puck page builder in admin; pages stored as JSON and rendered by the static site with the same blocks | FEAT-011 | 🟡 In Progress · 2026-12-11 scope note: the maintainer moved this ahead of FEAT-011 and chose to keep the editor fully inside this app; it no longer waits on FEAT-011. The site is the existing Next.js site, so its blocks are a second copy of the preview blocks, not a shared package (D-012). Phase 1 covers the service pages. **Internal half done:** `site_pages` table (draft and published Puck JSON), `/admin/site-pages` list and full-screen editor (10 blocks, phone/tablet/desktop preview in the site's fonts and colours, media library images), `SitePageBlocks` gate on every save (known blocks and fields only, length caps, safe links, library or `/images/` images), public `/api/pages` and `/api/page?path=`, `RevalidateSitePages` on publish/unpublish/move/delete · `./vendor/bin/phpunit` 390 pass on SQLite and on PostgreSQL 17 (13 in `SitePageTest`) · `npx tsc --noEmit` only BUG-011 · `eslint` + `prettier` clean on the new files · `vite build` · headless Chrome: list, editor preview in the site style, field edit, drag a block in, save keeps the API at 404, publish puts the edit and new block on the API, phone preview without sideways scroll. **Website half and import done (2026-12-11, continued):** 11 blocks (Comparison added; list styles, FAQ and project layouts so every service page fits), `site-pages:import` loads the nine service pages from `database/data/site-pages/` as drafts; in `bb_website_revamp` the blocks, `/api/revalidate` (bearer secret, path checks) and the nine service pages read the feed with fallback · `./vendor/bin/phpunit` 391 pass on SQLite and on PostgreSQL 17 (14 in `SitePageTest`, import test added) · website `tsc`, `eslint`, `next build` clean · headless Chrome with all nine imported pages published: text, images, links, title and description identical to the built-in pages and page heights equal to the pixel at 1440 px; editing a heading in the editor and publishing showed it on the local website in about 4 s, then it was restored. **Home page added (2026-12-11, continued):** 16 blocks (hero over a full photo, photo beside text, features with icons, photo cards, customer reviews; linked cards, full-width FAQ with **bold**/links/lists in answers checked like link fields, outlined second CTA button), `{modelCount}` `{minSqft}` `{maxSqft}` `{startingPrice}` `{lotsLeft}` filled by the website from its catalogue · `./vendor/bin/phpunit` 392 pass on SQLite and on PostgreSQL 17 (16 in `SitePageTest`) · website `tsc`, `eslint`, `next build` clean · headless Chrome: home page and all nine service pages identical in text, images, links, title and description, with equal section and page heights at 1440 px, also after a save through the editor; a heading edited and published reached the local website in about 3 s. **Elementor-style layer (2026-12-11):** Section block (1 to 4 column layouts, background colour or photo with overlay, spacing, width, column gap, vertical alignment, anchor) whose columns are Puck slots taking only the 11 widgets (Heading, Text, Image, Button, List, Icon box, Figure, Quote, Video, Spacer, Divider); `SitePageBlocks` cleans nested columns, checks YouTube/Vimeo addresses, resolves images inside columns; website `[...slug]` route shows published pages that have no page of their own (404 otherwise); `config/site_pages.php` lists connected and reserved addresses and the editor refuses reserved ones · `./vendor/bin/phpunit` 395 pass on SQLite and on PostgreSQL 17 (21 in `SitePageTest`) · website `tsc`, `eslint`, `next build` clean · headless Chrome: dragged a Section onto an empty page, Heading and Button into one column, Text and List into another, edited the heading, switched to three columns and black, published; the website showed it at `/fall-open-house` with columns stacking on a phone; `/no-such-page` stays 404. **Left:** maintainer's decision on content-only editing for existing pages, image picker browser check, commit. *2026-12-14: the 10 pages the builder was connected to (home and nine service pages) moved to content editing (FEAT-023 phase 4); their builder seed files and the `connected` list were removed, so the builder makes new pages only.* *2026-12-14: the maintainer chose content-only editing (FEAT-023); image picker checked in headless Chrome: two library photos chosen on `/services/residential-remodeling` (one top-level, one inside a list), published, shown on the website 1.1 s later and loaded through the image optimizer, then restored. Left: commit, by the maintainer.* **2026-12-16:** maintainer restored the original ten visual pages (D-017), keeping newer CMS/model safeguards; 442 backend tests and ten visual-page HTTP checks pass; visual acceptance pending. | — |
| FEAT-015 | Medium | Blog | Changing the address of a published post broke every link to it and lost its search ranking; the feed answered the old address with 404. Found in the SEO review of FEAT-010 | Old addresses of a post that has been public are kept in `blog_slug_redirects` (pointing at the post, so renames chain to the current address). `GET /api/blog/posts/{old}` answers 301 with the new address; `GET /api/blog/redirects` lists them for the site to build permanent redirects. No other post can take an old address (validation and generated slugs); a post can take its own back. The editor warns that the old address will redirect and lists the old ones | `database/migrations/2026_12_10_000002_create_blog_slug_redirects_table.php`, `app/Models/BlogSlugRedirect.php`, `app/Models/BlogPost.php`, `app/Http/Controllers/BlogPostController.php`, `app/Http/Controllers/Api/BlogController.php`, `routes/api.php`, `resources/js/pages/admin/blog/edit.tsx` | 🔵 Verified 2026-12-10 · `dev-kev` · `./vendor/bin/phpunit` 368 pass (`BlogSeoTest`: redirect, draft rename, chained renames and taking back, old address reserved, hidden/deleted post); blog tests also on PostgreSQL 17 · headless Chrome: renamed the sample post, note shown, "Also reachable from" listed, old address answered 301 (sample post restored afterwards) | — |
| FEAT-016 | Medium | Blog | Alt text was optional and nothing asked for it, so images could reach the site undescribed. Found in the SEO review of FEAT-010 | Picking an image without alt text asks for a description first (saved in the media library; "Use without alt text" still possible). The cover card takes alt text in place. A banner counts undescribed images before publishing. Saving a post and the feed fill blank alt text on library images from the library; alt written in the post is kept. Describing an image used in a published post rebuilds the site | `app/Support/BlogHtml.php` (`fillImageAlts`), `app/Support/BlogFeed.php`, `app/Models/BlogMedia.php`, `app/Http/Controllers/BlogMediaController.php`, `resources/js/components/blog/alt-text-field.tsx`, `resources/js/components/blog/media-picker-dialog.tsx`, `resources/js/pages/admin/blog/edit.tsx` | 🔵 Verified 2026-12-10 · `dev-kev` · `./vendor/bin/phpunit` 368 pass (`BlogSeoTest`: fill on save, fill in the feed, rebuild only for published use) · headless Chrome: uploaded an image in the picker, described it in the new step, inserted with its alt text, no warning shown; no console errors · `npx tsc --noEmit` only BUG-011 · `eslint` + `prettier --check` + `pint` clean | — |
| FEAT-017 | Low | Blog | Media library images are stored as JPEG only; WebP is about a third smaller, and page speed counts toward ranking. Found in the SEO review of FEAT-010 | Uploads now also store WebP renditions (full and thumb, quality 78), served at `/blog/media/{uuid}/webp` and `/thumb-webp`. The feed gives covers `webp_url` / `webp_thumb_url` (null if not converted) and wraps body images in `<picture>` with a WebP `<source>`, JPEG kept as the `<img>` fallback; RSS carries no bodies, so it is unchanged. `php artisan blog:media-webp` converts images stored earlier (idempotent; queues one rebuild when it converts any). 2026-12-10: the plan said "for feeds and email"; there is no email and RSS has no images, so the fallback is only the `<img>` inside `<picture>` | `database/migrations/2026_12_10_000003_add_webp_to_blog_media_table.php`, `app/Support/BlogMediaStorage.php`, `app/Models/BlogMedia.php`, `app/Http/Controllers/BlogMediaController.php`, `app/Support/BlogFeed.php`, `app/Console/Commands/AddBlogMediaWebp.php`, `routes/web.php` | 🔵 Verified 2026-12-10 · `dev-kev` · `./vendor/bin/phpunit` 371 pass (`BlogWebpTest`: upload stores and serves WebP at the right sizes and deletes it, feed `<picture>` for full and thumb and none for unconverted, backfill once with one rebuild); blog tests also on PostgreSQL 17 · local: migrated, `php artisan blog:media-webp` converted the 2 demo images, `/webp` and `/thumb-webp` serve `image/webp`, the feed shows `<picture>` | — |
| FEAT-023 | Medium | Website | The website's own pages (about 40 hand-written pages) cannot be edited from the admin, and rebuilding them in the page builder changed their design on phone and tablet (Session 16) | Edit only their words, photos and links in a form, with the layout kept in the website's code: one definition per page in `resources/site-content/*.json` (sections, typed fields, length caps, today's text as defaults), `SiteContent` checks every save like `SitePageBlocks` (safe links, library or `/images/` photos), `site_pages.kind` = `content`, `/api/page` sends `{kind: content, values}`; on the website each page reads `src/content/pages/<page>.json` and lays the published values over it, any empty field or failure showing its own text | FEAT-014 | 🟡 In Progress · 2026-12-11 phase 1: `/cornerstone-estates`, `/build-a-home`, `/gallery`, `/who-is-jesus`; form at `/admin/site-pages/{id}/edit` (sections, "Use original", lists with add/move/remove, image picker, publish/unpublish; no move or delete) · `./vendor/bin/phpunit` 405 pass on SQLite and on PostgreSQL 17 (10 in `SiteContentTest`) · Pint, Prettier, ESLint clean, `vite build` · website `tsc`, `eslint`, `next build` clean · rendered HTML of all four pages identical to before (only a React comment marker and trailing spaces differ), also when the text comes from the internal app; screenshots at 1440/768/390 px pixel-identical except the lazily loaded photo grids, which differ between two runs of the unchanged site too · headless Chrome: unsafe link refused with its field named, gallery title edited and published reached the website in 1.2 s, a list item added and saved. **Phase 2 (2026-12-11):** nine more pages (About, Team, Careers, How It Works, Services, Learn and three Learn guides); shared website sections in `src/components/cms/content-sections.tsx` with the pages' original markup · `./vendor/bin/phpunit` 405 pass, `SiteContentTest` + `SitePageTest` also on PostgreSQL 17 · website `tsc`, `eslint`, `next build` clean · rendered HTML of all nine identical to before, also when served from the internal app; screenshots at 1440/768/390 px identical except lazily loaded photos, which differ more between two runs of the same build · headless Chrome: Team heading edited and a checklist line added through the form reached the website in 5 s, then restored. **Phase 3 (2026-12-11):** the remaining 15 pages (`/services/residential-remodeling`, `/communities`, `/learn/locations`, the five `/find-a-home` overview pages, `/projects`, `/projects/by-model`, `/accessibility`, `/privacy`, `/terms` and both `/learn/tools` pages, all their text, not just headings); new `choice` field type (fixed options, used for the case-study filter and the Cornerstone feature icons); legal pages share `src/components/cms/legal-sections.tsx`; optional link-preview description for the three legal pages; data from the website's lib (home models, community profiles, lot count, drive times) stays in code. `/start-your-build` left out: the website redirects it to `/` · `./vendor/bin/phpunit` 406 pass (11 in `SiteContentTest`, new: choice field accepts only its options) · Pint, Prettier, ESLint clean · website `tsc`, `eslint`, `next build` clean · rendered HTML of all 15 identical to before including metadata, also when served from the internal app; screenshots at 1440/768/390 px same heights, small differences only on lazily loaded photos · headless Chrome: Projects title and a case study's filter changed through the form reached the website in 2.6 s and the project moved to the "Remodel" filter, then restored. **Review (2026-12-14):** all 28 editors open in headless Chrome with no console errors, no broken photos and nothing differing from the original text, and every website page returns 200; long text boxes now grow to show their whole text (up to 16 lines) and list items show their first text beside their number (`Section 3 · Who we are`) · `./vendor/bin/phpunit` 406 pass, Prettier, ESLint, `vite build` clean. **Phase 4 (2026-12-14):** the maintainer asked for the home page and the nine service pages to keep the website's own design with all their content editable, so they move from the page builder to content editing: 10 new definitions (every heading, text, list, card, project with up to five photos and labels, FAQ, button and photo; home FAQ answers keep **bold**, links and lists; figures from the home-model catalogue and drive times stay in code), website service sections shared in `src/components/cms/service-sections.tsx`, the 10 addresses moved from `connected` to `reserved` in `config/site_pages.php` (the `connected` list is gone), the builder seed files in `database/data/site-pages/` removed and `site-pages:import` now adds content pages only; the 10 local builder rows were backed up and deleted · `./vendor/bin/phpunit` 406 pass (import test rewritten, `/` and `/services/eifs` now refused for builder pages) · Pint clean · website `tsc`, `next build` clean, `eslint` clean on the changed files (`eslint src` has 3 older errors, BUG-019) · rendered HTML of all 10 identical to before including metadata, from the website's own text and when published from the internal app; screenshots at 1440/768/390 px same heights, differences only where photos load lazily · headless Chrome: home title and a FAQ answer with bold text, and a Stick & Timber project photo label, edited and published, reached the website in about 2 s, then restored. **Left:** commit, by the maintainer; record pages (home models, communities, projects detail pages) as records, not page text | — |
| FEAT-020 | Medium | Website CMS | Repeated home-model data is hard-coded across the website; Claude left admin/API scaffolding unfinished | Model records, lot settings, shared public feed, tag refresh, connected catalogue/figures/detail pages, complete fallback (D-014) | FEAT-014 | 🟡 In Progress 2026-12-14 · implementation complete locally; backend suite and both builds pass; 5 website feed tests and 32 local HTTP checks pass; desktop/tablet/mobile visual and admin-screen acceptance remain open; uncommitted in both repositories · see HOME-MODELS-HANDOFF.md | — |
| FEAT-021 | High | CMS publishing | Models publish immediately; pages/models lack recoverable revisions, stale-editor protection and visible refresh outcomes | Private model drafts, any-admin review/publish, history/restore, version conflicts and delivery/retry tracking (D-015) | FEAT-020 | 🟡 In Progress 2026-12-16 · implemented locally; 11 workflow tests, full 438-test suite, HTTP checks and both builds pass; admin-screen/visual acceptance and release pending | — |
| FEAT-022 | Medium | CMS coverage | Gallery collections, community/location details, completed project, model editorial content and shared settings remain code-managed | Expand typed content and consumers; 45 page editors plus Website Settings (D-016) | FEAT-023 | 🟡 In Progress 2026-12-16 · implemented locally; 16 expanded HTTP checks, 46 source/default parity checks, TypeScript/lint and builds pass; visual/staff acceptance and release pending | — |

| FEAT-018 | Medium | Projects | The project page was an estimating sheet with a row of buttons to loosely linked pages. Photos had no before/after meaning, daily logs lived in a separate global feed, and the Photos upload invented "Photos added from the project gallery." logs to hold its pictures. The maintainer asked for a project page built around before/after photos with daily logs on the project (phase 1 of the Projects rebuild) | Tabbed project page: **Overview** (new `projects/show`: before/after pair, details, latest log, open tasks; Edit details and Delete moved here), **Photos**, **Daily Logs** (`projects/{id}/daily-logs`), **Tasks**, **Estimate** (the old page, unchanged, at `projects/{id}/estimate`; new projects land there), **Budget** and **POs** (admin only, as their routes), **Selections**. `daily_log_photos` extended in place: `project_id`, `stage` (before/during/after), `taken_on`, `uploaded_by_user_id`, `caption`; `daily_log_id` now nullable. `projects.cover_photo_id`. Photos tab uploads with a stage and creates no log; stage sections, re-tag and caption (uploader or admin), Set as cover (admin), side-by-side Before/After compare. The migration backfills from each photo's log, moves photos off the placeholder logs and deletes those logs (only when nothing else was filled in). The projects list is a card grid with the cover (else newest After, else newest photo), status, last log date and photo count. Log form, log card and photo viewer extracted to `components/daily-logs/`; date helpers in `lib/dates.ts`. See D-012 | — | 🔵 Verified 2026-12-10 · `feat/FEAT-018-project-photos-logs` · `./vendor/bin/phpunit` 354 pass (15 in `ProjectPhotoGalleryTest`, 8 in `ProjectOverviewTest`) · migrate, rollback, migrate on local PostgreSQL kept all 8 photos · browser pass as admin (list, Overview, upload as Before, re-tag, caption, cover, compare, add a log, every tab) and crew (no Budget/POs tabs, no re-tag/cover/delete on others' photos) | — |
| FEAT-019 | Medium | Dev board | Dev tasks hold only text: no screenshots, no discussion, and the centered dialog is cramped for either. The maintainer asked for task images, task comments, counts on the cards, and a side panel | `dev_task_comments` (task, author, nullable body) and `dev_task_images` (task, nullable comment id, uploader, path, name, size); files kept as uploaded on the `public` disk under `dev-task-images/{task}` (D-013). **Images:** "Add image" (several at once) or paste a screenshot anywhere in the panel; a clipboard that also holds plain text pastes as text. A new task previews them and uploads them with the task; an existing task uploads each batch at once. Clicking a thumbnail (saved, pending or on a comment) opens it full size in a viewer on the same page, with previous/next and the arrow keys; closing it leaves the panel open. *2026-12-11: changed from opening in a new tab, at the maintainer's request. Later the same day: images showed broken locally because their URL came from `APP_URL` (`http://localhost`) while the app ran on `127.0.0.1:8000`; `DevTaskImage::url` is now root-relative (`/storage/...`). Found before merge, so no new ID.* × asks first (pending previews are removed without asking). JPG/PNG/GIF/WebP, 10 MB each, 10 per upload, 25 MB per batch, checked in the browser and in `DevTaskImageStorage::rules()`. **Comments:** "Comments (n)", box on top, newest first, author and time; text, images or both, never blank; own "Image" button; a paste in the box goes to the comment; Ctrl+Enter posts; only the author deletes. Deleting an image, a comment or a task removes the files (after commit). **Board:** cards show image and comment counts (hidden at zero); the task form is a right-hand `Sheet` (36rem, full width on phones) with a scrolling body and pinned footer; presses in a dropdown never close it. Nested routes use scoped bindings (another task's image or comment, or a comment's image on the task route, is a 404) | FEAT-008 | 🔵 Verified 2026-12-11 · `feat/FEAT-019-dev-board-attachments` · `./vendor/bin/phpunit` 381 pass (27 in `DevTaskAttachmentsTest`, 15 in `DevBoardTest`) · `eslint` + `prettier --check` clean on the Dev Board files · `vite build` ok · Playwright pass on local PostgreSQL, 35 checks (panel width and pinned footer on desktop and phone, Select picks keep it open, pick/paste/text-paste, browser-side limits, upload, remove, comments, Ctrl+Enter, comment paste, counts, delete; no console errors) · viewer: Playwright, 12 checks (opens from pending, saved and comment thumbnails; no new tab or navigation; arrows and Next; Escape and outside click close only the viewer) | — |
| UX-004 | Low | Leads | On the CRM pipeline, a lead card and "New Lead" open a centered dialog that scrolls as a whole, so Save scrolls out of view; the maintainer asked for the Dev Board's right-hand panel there too | Shared `components/buffalobuilt/side-panel.tsx` (`SidePanel`: right-hand `Sheet`, 36rem, full width on phones, scrolling body, pinned footer, presses in dropdowns and toasts never close it), used by the Dev Board task form and by `LeadFormModal`. Lead fields, validation, Full details link and the inline delete confirmation are unchanged | FEAT-019 | 🔵 Verified 2026-12-11 · `feat/FEAT-019-dev-board-attachments` · front end only; `eslint` clean on the changed files (the 2 `no-explicit-any` errors in the untouched `leads/index.tsx` are older), `tsc` only BUG-011 · Playwright, 23 checks: new and edit lead panels (width and pinned footer on desktop and phone; Priority, Source and Assigned To picks keep it open; create, edit, inline delete) and a Dev Board panel regression pass; no console errors | — |
| UX-009 | Medium | Navigation | On phones the only way into the menu is the bare panel icon at the top left; staff who are not used to apps do not recognise it as the menu, so they cannot move between pages | Phone-only bottom bar (Home, Leads, Projects, Menu; Menu opens the full menu) in `components/buffalobuilt/mobile-bottom-nav.tsx`; below `md` the header has no menu control, so the bar's Menu button is the one way in, and desktop keeps the collapse icon. *2026-12-17: a labelled "☰ Menu" header button was first added too; the maintainer removed it the same day as a duplicate of the bar's More button, which was then renamed Menu.* `--bottom-nav-offset` (app.css, 0 unless the bar is on the page below `md`) pads the content column, so the last content, full-height boards and the feedback button stay above the bar. The maintainer chose this over a label-only fix (2026-12-17) | — | 🟢 Fixed 2026-12-17 · `feat/UX-009-mobile-bottom-nav` · `./vendor/bin/phpunit` 485 pass · `npx tsc --noEmit` clean · `eslint` + `prettier --check` clean on the changed files · Playwright at 390×844 as crew and admin and at 1280×800, 49 checks (bar items and current tab, no menu control in the phone header, Menu opens and a tap beside closes the menu, Projects stays current on project tabs, last content and feedback button above the bar on 4 pages, CRM and Dev Board boards end at the bar, Menu marked on admin pages, desktop unchanged, no console errors) · check on a real phone by the maintainer pending | — |
| UX-010 | Medium | Projects | On phones the project tab row (Overview, Photos, Daily Logs, Tasks, Estimate, Budget, POs, Selections) runs off the right edge with nothing to show it scrolls, so Tasks and the tabs after it look missing. Found during the UX-009 phone sweep. *2026-12-17 scope: the same happens on tablets and small laptops with the sidebar open (at 820 px Budget, POs and Selections were off-screen), so the fix covers every width below 1280 px.* | `ProjectTabs` (`components/projects/project-tabs.tsx`, used by all eight project pages) shows a grid of large tiles below `xl`: icon over label, the current tab filled dark, 3 columns for crew (6 tabs) and 4 for admins (8), one row of 6 or 8 from `md`/`lg`. From `xl` the underlined strip returns and wraps instead of scrolling, so no tab is ever off-screen | — | 🟢 Fixed 2026-12-17 · `fix/UX-010-project-tabs-on-phones` · `./vendor/bin/phpunit` 485 pass · `npx tsc --noEmit` clean · `eslint` + `prettier --check` clean · Playwright, 112 checks: on all 6 crew and 8 admin project pages at 390 px every tab is on screen in order, tiles 114×64 (crew) and 84×64 (admin), labels on one line, only the current tab marked, tapping a tile opens it; at 820, 1024, 1280 and 1440 px all 8 tabs fully visible (tiles, tiles in one row, then the strip) · 2 checks fail on older tasks, not this change: Budget 3 px wide (UX-011) and the POs page key warning (BUG-018) · check on a real phone by the maintainer pending | — |
| UX-011 | Low | Layout | Two pages still widen on phones because a button row does not wrap: at 390 px the lead page (`/admin/leads/{lead}`) overflows by 171 px at its activity buttons (Log Meeting and after), and the project Budget page by 3 px at "Generate from catalog". Found during the UX-009 phone sweep; same cause as UX-005 | Lead page: the four activity buttons are a 2×2 grid on phones and one wrapping row from `sm`. Budget: the totals-and-buttons row and the button row wrap. Only those lines changed; both files were already off Prettier on `main` (DX-002) and were not reformatted | — | 🟢 Fixed 2026-12-17 · `fix/UX-011-button-rows-wrap` · `./vendor/bin/phpunit` 485 pass · `npx tsc --noEmit` clean · `eslint` clean on both files · Playwright sweep of all 34 page visits (24 admin, 10 crew): 0 px page overflow everywhere at 390 px; at 360 px only Website Settings overflows (UX-013); lead and Budget screenshots checked at 360 px · check on a real phone by the maintainer pending | — |
| UX-013 | Low | Website CMS | At 360 px (small Android phones) the Website Settings editor (`/admin/website-settings`) is 28 px too wide: its intro text and the SEO section fields run past the screen edge. 390 px is fine. Found while verifying UX-011 | Let the content editor's header and field rows shrink (`min-w-0`, wrapping long words) in the site-content editor; check with the CMS owner first, as FEAT-022 is still in progress | — | 🔴 Pending | — |
| UX-014 | Medium | Website CMS | The drag-and-drop page editor (`/admin/site-pages/{id}/edit`, Puck) stays light when the app is in dark mode, and its header buttons are our own components, which do follow dark mode. On the light header the disabled dark-theme "Save draft" button is grey on grey (contrast 1.04:1), so its label cannot be read. Reported by the maintainer 2026-12-17 | Map Puck's colour tokens (its `puck-tokens` layer) onto the app's dark palette under `.dark` in `app.css`: surfaces, text, borders, the greys it uses directly, and a lighter blue for selection, links and focus. The website preview keeps its own colours: its blocks use only `site-*` colours | — | 🟢 Fixed 2026-12-17 · `fix/UX-014-editor-dark-mode` · `./vendor/bin/phpunit` 485 pass · `prettier --check` clean · Playwright at 1440×900 on a temporary unpublished builder page (deleted afterwards; no revisions or refresh rows written), 20 checks: dark header, block list and field panel; Save draft (disabled) 5.05:1 in dark (1.04:1 before) and 3.92:1 in light, Pages and Publish ≥ 16:1 both modes; preview site background white in both; light mode identical to before; no console errors · the preview differs between modes only in Puck's own drop-zone outline · check by the maintainer pending | — |
| BUG-028 | Low | Website CMS | The drag-and-drop editor page is 36 px taller than the window: the Revision history bar sits above a `h-dvh` editor, so the page scrolls and the bottom 36 px of the editor (the end of the field panel) is below the screen. Present since `bd86f6d`. Found while verifying UX-014 | Make the page a full-height column with the bar fixed and the editor `flex-1 min-h-0`, so the two together fit the window; check with the CMS owner | — | 🔴 Pending | — |
| UX-012 | Low | Forms | iPhone Safari zooms the page when a field under 16 px is tapped; at 390 px the project Budget page has 60 such fields and the blog editor 2. The login page already uses 16 px fields (UX-002). Found during the UX-009 phone sweep | One unlayered rule in `app.css`: below `md` every typing field (inputs except checkbox/radio/file/range/color, selects, textareas) gets 16 px, overriding its own `text-*` class; `md` and up keep each field's size. The shared `ui/input` already did this; the misses were fields with their own smaller class (Budget inline fields 12–14 px, `ui/textarea` 14 px) | — | 🟢 Fixed 2026-12-17 · `fix/UX-012-no-zoom-on-fields` · `./vendor/bin/phpunit` 485 pass · `prettier --check` clean · Playwright: on 8 field-heavy pages (Budget 141 fields, blog editor, Website Settings 43, Estimate, profile, CRM and Dev Board search) 0 fields under 16 px at 390 and 360 px (Budget 140 and blog 2 before); at 1280 px every field's size and height identical to before, 768 px unchanged; Budget fields clip nothing (24/28/40 px boxes); full 34-visit sweep at 390 px: 0 zoom fields and 0 px overflow everywhere · check on a real iPhone by the maintainer pending | — |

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

### FEAT-010 — Blog CMS and feed · 🔵 Verified

Requested 2026-12-10. The maintainer chose a static public site that reads a blog feed from this app,
admin-only editing, no AI or auto-created posts for now, and no import of old posts (D-010).

**Admin.** Sidebar → Blog (`/admin/blog`): post list with search, status, and category filters;
Categories dialog (renaming keeps the slug, so site links hold); Media library tab. The editor has a
TipTap body (H2–H4, lists, quote, links, images from the library), excerpt, cover, category, tags,
slug, search title and description with a result preview, and Save draft / Publish / Update /
Unpublish. Preview shows the last saved version. An image used as a cover or in a body cannot be
deleted.

**Safety.** `BlogHtml::sanitize` (symfony/html-sanitizer 7.4, matching the other Symfony packages and
PHP 8.2) keeps only the editor's elements, forces `rel="noopener noreferrer"` on links, and drops
images that are not site-relative, so only library images survive. Bodies store `/blog/media/{uuid}`
paths; the feed makes them absolute. Uploads are re-encoded as JPEG, which also strips EXIF/GPS.

**Feed.** `GET /api/blog/posts` (`category`, `tag`, `per_page` ≤ 100, validated),
`/api/blog/posts/{slug}` (with `body_html`), `/api/blog/categories`, and `/blog/feed.xml`; all public,
published posts only, `throttle:api-blog` (300/min per IP). Post links use `STATIC_SITE_URL`, falling
back to `APP_URL`. Publishing, editing a published post, unpublishing, deleting a published post,
and renaming or deleting a category with published posts queue `RebuildStaticSite` after commit
(unique for 60 s), which POSTs to `STATIC_SITE_DEPLOY_HOOK` when it is set.

**Later additions (same day).** FEAT-015: renamed published posts keep their old addresses as
redirects (`/api/blog/redirects`, 301 from `/api/blog/posts/{old}`; D-011). FEAT-016: the editor asks
for alt text, and blank alt text on library images is filled from the library on save and in the
feed; describing an image used in a published post queues a rebuild.

FEAT-017: images are also stored as WebP and the feed offers both (`<picture>` in bodies).

**Not covered.** No scheduled publishing. The admin screens still show the JPEG versions.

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
