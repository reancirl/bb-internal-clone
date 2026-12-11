# Architectural Decisions

Append-only. Newest at the bottom. A decision recorded here is not reversed by a later session
without a new entry that supersedes it.

Format: ID · date · decision · why · consequences · related tasks.

---

## D-001 · 2026-09-05 · Inertia props are the only server state; no client store

**Why.** Every page is server-rendered on navigation and receives fresh props; local `useState`
covers dialogs and drafts. The audit found no state that needs to outlive a page visit.

**Consequences.** Do not introduce Redux, Zustand, or TanStack Query. Optimistic local copies are
allowed only where the interaction demands it (the CRM kanban keeps one, re-synced from props and
rolled back on error).

**Related.** Audit §5.

---

## D-002 · 2026-09-05 · Work is tracked in root Markdown files, not GitHub Issues

**Why.** The repository is public and the backlog contains unfixed security findings that should not
be published before they are fixed. AI sessions also read files far cheaper than they query an API.

**Consequences.** `STATUS.md` is the single source of truth. Revisit if a second maintainer joins or
the repository becomes private.

**Related.** D-005.

---

## D-003 · 2026-09-05 · Money stays integer cents everywhere except the price book

**Why.** Existing data and a documented convention. Conversion happens once, at the price-book
boundary, in `TakeoffCosting::toCents`.

**Consequences.** Never add a new decimal money column. Frontend helpers must encode the unit in
their name (`formatCents` versus `formatDollars`) so an auto-import cannot render a value 100× off.

**Related.** Audit §3, REF-003.

---

## D-004 · 2026-09-05 · Web and API surfaces share implementations, never copies

**Why.** Five controller pairs are currently duplicated, so every rule change must be made twice and
the API half is untested. The audit found this to be the single largest maintainability cost.

**Consequences.** REF-001 introduces shared FormRequests, transformers, and a `TimeCardService`. Any
new endpoint added to either surface uses them from the start.

**Related.** Audit §13, REF-001, TEST-001.

---

## D-005 · 2026-09-05 · `docs/` stays gitignored; tracking files live at the repository root

**Why.** The original plan was to un-ignore `docs/` so decisions and session history would version
with the code. On inspection `docs/11-deployment.md` contains the production server IP, the SSH
username, and the application path, and this repository is public on GitHub. Publishing it would
disclose half of a production login.

**Consequences.** `STATUS.md`, `DECISIONS.md`, `SESSIONS.md`, and `AUDIT-2026-09.md` sit at the
repository root instead of under `docs/`. `.gitignore` keeps `/docs` excluded and is not changed.
Anything written into `docs/` remains local to one machine. If the repository is ever made private,
this decision can be revisited and the files consolidated under `docs/`.

**Related.** D-002, SEC-004.

---

## D-006 · 2026-11-12 · A lead belongs to one funnel, and both funnels share the same stages

**Why.** Spec-home sales need a board of their own. A second copy of the stage list would drift, and
resetting the stage on a move would throw away the sales work already done.

**Consequences.** `leads.funnel` is `general` (the existing sales pipeline) or `cornerstone`. The
column default is `general`, so website intake and every existing lead stay on the sales board.
Moving a lead changes only the funnel. Pipeline analytics and both dashboards are filtered so the two
funnels are not added together. The flat `/leads` inbox still shows every lead.

**Related.** FEAT-002.

---

## D-007 · 2026-11-19 · Lead texts go out through RingCentral, not textbee

**Why.** The maintainer has a RingCentral account and asked to replace textbee as the SMS provider.
The alert path (who is texted, and what the message says) did not change.

**Consequences.** `SMS_DRIVER=ringcentral` uses `RingCentralSmsSender`. textbee and its env vars are
gone. Credentials stay in `RINGCENTRAL_CLIENT_ID`, `RINGCENTRAL_CLIENT_SECRET`, `RINGCENTRAL_JWT`,
and `RINGCENTRAL_FROM`. The from-number has to belong to the JWT user's extension and have the
SmsSender feature. `log` remains the default. Delivery to a Philippine number depends on that
RingCentral account; the app does not fall back to another provider.

**Related.** FEAT-001.

---

## D-008 · 2026-11-26 · The feedback widget always posts through the server relay

**Why.** SS LawnOps can also post straight from the browser to Planora when `VITE_PLANORA_API_URL`
and `VITE_INTAKE_KEY` are set, which compiles the intake key into the public JavaScript bundle. This
app's widget is public (it shows on the login page), so a key in the bundle would let anyone file
reports into Planora from anywhere, without this app's rate limit.

**Consequences.** Only `POST /api/bug-report` is used. The intake key lives in the server `.env`
(`INTAKE_KEY`) and never reaches the browser. Each IP is held to 10 reports per 10 minutes. Screenshots
pass through this server, so PHP's `upload_max_filesize` (≥ 5M) and `post_max_size` (≥ 28M) must allow
them; a body over `post_max_size` gets the same field error as an oversize screenshot.

**Related.** FEAT-004.

---

## D-009 · 2026-12-05 · Whose turn it is on a lead is set by hand; last contact is recorded

**Why.** Activities do not say whether a call or email went out or came in, so the app cannot tell
whose turn it is. Guessing would sort leads into the wrong section. The client asked for "how long
since contact", so that is stored as a time that only moves forward, not worked out on every page load.

**Consequences.** `leads.turn` is `ours`, `theirs`, or `ghosted`, changed from the card. Handing the turn
to either side counts as contact; ghosting does not. Logging a call, email, meeting, or text counts as
contact unless it is only scheduled ahead. Moving a lead between columns keeps its turn. Which columns
split by turn is a column setting (`lead_stages.tracks_turns`), on for Qualified and Proposal Sent.

**Related.** FEAT-006.

## D-012 · 2026-12-10 · Photos belong to the project and carry a stage; a daily log is optional

**Why.** The client documents jobs as before and after. Until now every photo had to sit on a daily
log, so the Photos page made up "Photos added from the project gallery." logs to hold uploads, and
nothing said whether a picture showed the site before or after the work. That cluttered the logs and
left no way to show a before/after pair.

**Consequences.** `daily_log_photos` was extended in place rather than copied into a new table, so
file paths, photo routes and the existing log photos keep working. Every row has a `project_id`, a
`stage` (`before`, `during`, `after`), a `taken_on` day and an uploader; `daily_log_id` is optional.
Photos added to a log are "during" photos dated by the log, and moving the log moves them. Deleting a
log still deletes its photos. Admins and the uploader (or the log's author) can re-tag, caption and
delete a photo; only admins choose the cover. The model keeps its old name, `DailyLogPhoto`. The
migration removed the placeholder logs, keeping their photos on the project; `down()` recreates one
placeholder log per project, uploader and day.

**Related.** FEAT-018, REF-002.

## D-013 · 2026-12-11 · Dev task images are kept as uploaded, on the public disk

**Why.** Dev task images are mostly screenshots of the app. The photo pipelines (daily logs, task
photos) re-encode to JPEG and shrink to 1600 px, which blurs text and stops GIFs animating, and they
serve files through auth-guarded routes on the private disk. The maintainer asked for full-size images
that open in a new tab, stored on the public disk.

**Consequences.** `DevTaskImageStorage` stores the file as uploaded under
`dev-task-images/{task}/` with a random name and the extension from its content; there are no
renditions, and the thumbnails are the same file scaled by CSS. Anyone holding an image's URL can open
it without signing in, so the names must stay unguessable and these images must not hold secrets the
public repository's owners would not post. Production needs `php artisan storage:link`. Files are
deleted after the database commit (model hooks plus `DB::afterCommit`), so a rolled-back delete keeps
them. Comment images share the table, told apart by `dev_task_comment_id`.

**Related.** FEAT-019, FEAT-008.
