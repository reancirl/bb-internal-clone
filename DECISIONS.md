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

---

## D-010 · 2026-12-10 · The blog lives here and reaches a static website through a read-only feed

**Why.** The maintainer wants a blog without replacing the marketing site, edited by admins only. Serving
public pages from this app would need SSR (configured but never deployed) and would put the public
site on the server that holds pricing and customer data. A static site that reads a feed at build
time keeps the two apart and needs no server of its own.

**Consequences.** Posts, categories, and images are managed in this app. The website reads
`/api/blog/*` (published posts only, public, throttled) and rebuilds when `RebuildStaticSite` calls
its deploy hook. Bodies are stored as sanitized HTML, so the site can render them without its own
sanitizer; images must come from the media library. A static site cannot hold a secret, so its
contact form needs its own public endpoint (FEAT-012), not the `leads:create` token. Later phases:
the static site (FEAT-011), AI-drafted posts saved as drafts only (FEAT-013), and a page builder whose
blocks the site shares (FEAT-014).

**Related.** FEAT-010, FEAT-011, FEAT-012, FEAT-013, FEAT-014.

## D-011 · 2026-12-10 · A renamed post keeps its old addresses as redirects instead of being locked

**Why.** Changing a published post's address broke links and lost its ranking. Locking the address
after publishing would stop that but also stop fixing a typo or a poor address. Keeping each old
address and redirecting it costs one small table.

**Consequences.** `blog_slug_redirects` rows point at the post, not at a slug, so any number of renames
lead to the current address. Old addresses stay reserved for their post. The feed answers an old
address with 301 and lists all redirects at `/api/blog/redirects`; the static site (FEAT-011) must turn
that list into permanent redirects. Only addresses a post had while it had been published are kept:
a draft's address was never public.

**Related.** FEAT-015, FEAT-010, FEAT-011.

## D-018 · 2026-12-11 · Website pages are edited here with Puck and rendered by the site from a feed

**Why.** The maintainer wants Elementor-style editing of buffalobuiltllc.com, with the editor fully
inside this app. The site already exists as a Next.js site with hand-written pages, so D-010's plan to
share block components from a new Astro site no longer applies. Puck (MIT, React) gives drag and drop,
field panels, and phone/tablet/desktop previews with the blocks we define. Free-form layout
(Elementor's anything-anywhere) was not chosen: fixed blocks keep the site's design, speed, and SEO.

**Consequences.** Pages live in `site_pages` with a draft and a published copy of the Puck JSON;
saving never changes the live page. `SitePageBlocks` rebuilds every save from its schema, so the site
only ever receives known blocks and fields, capped strings, safe links, and images from the media
library or the site's `/images` folder. Every block exists twice: the preview copy in
`resources/js/components/site-pages/blocks.tsx` (site colours renamed to `site-` tokens so they do
not clash with the app theme) and the website's copy. A block change must be made on both sides and
in `SitePageBlocks`. The site asks `/api/page?path=` per address and falls back to its built-in page
on 404, so pages move over one at a time and unpublishing restores the old page. Publishing calls the
site's `/api/revalidate` with `STATIC_SITE_REVALIDATE_SECRET` to refresh only the changed addresses.

**Related.** FEAT-014, FEAT-011, D-010.

## D-014 · 2026-12-14 · Repeated home-model data lives in admin records

**Why.** Prices, dimensions, bedroom/bathroom counts and photos appeared in several website code
files. Claude's unfinished handoff added the admin/API scaffold but had not connected consumers.
Model records now supply the active catalogue, model detail pages, shared figures and sitemap.
Cornerstone lot counts are separate settings for now; they are not linked to individual sales.

**Consequences.** Money stays in integer cents internally and goes to the website in dollars,
including cents. Saves queue a refresh of the `home-models` tag. Hidden models are excluded from
listings and aggregate figures but keep their public detail URLs. An empty valid catalogue is
authoritative; unavailable or malformed feeds use the built-in catalogue, which can be older.
The six existing detailed page layouts retain their presentation and share the record feed and
presentation helpers; their repeated facts are record-bound. Editorial text, finish-option
illustrations and completed-project history remain page content. Defaults preserve existing detail
photos/captions in both the import and website fallback. The import does not overwrite staff edits.
Models publish on save; draft publishing remains specific to site pages.

**15 December follow-up (BUG-020–BUG-025).** Model address history now points to the current model
record and reserves old slugs against other models. Reclaiming one's own address removes that alias;
deletion cascades history. Intentional empty page text/lists are distinct from missing or invalid
data; Use original explicitly restores defaults. Required fixed-layout image slots retain image
fallbacks. Page publish/unpublish and shared-image alt changes refresh the `site-pages` tag, including
the published builder-page list used by the sitemap. Draft and published snapshots both protect
media deletion. Factual model FAQs and metadata are generated from current records; staff-authored
descriptions remain editable, and unchanged imported copy is replaced with current specifications
when those specifications change.

**Numbering.** D-013 is already used on origin/main for Dev Board image storage, so this decision
uses D-014. The home-model feature is FEAT-020; FEAT-019 is already assigned to Dev Board attachments.

**Related.** FEAT-020, FEAT-014, D-018, `HOME-MODELS-HANDOFF.md`.

## D-015 · 2026-12-16 · Model publication requires review; any admin may approve

The maintainer explicitly approved same-admin review/publication. Saving a model creates a private
draft; submission marks the saved version ready for review; any admin, including its submitter,
can approve and publish it. Editing a submitted version requires review again. Existing records
remain published during migration. Lot availability and model order remain immediate actions.

Pages and models retain revision snapshots with actor/action. Restores create drafts and keep the
current address. Current editors send version tokens and only advance them after successful saves;
stale requests fail rather than overwrite another admin. Older clients may omit tokens. Missing
revision images prevent restoration. History does not retroactively recover older activity.

Refresh requests are tracked in CMS Activity, including configuration failures and retries. Delivery
means the website accepted invalidation, not that staff verified the final rendering. Queue workers
and the matching website deployment remain operational prerequisites.

## D-016 · 2026-12-16 · Expand content editing while keeping layouts in code

The remaining content gaps use typed, nested content schemas: gallery collections/photos,
community profiles/location guides, Cornerstone map data, completed-project history, model-page
wording/illustrations and shared website settings. There are 45 page definitions plus settings.
Current model facts remain in model records; historical completed-project specifications remain
separate. Dynamic model summaries/FAQs and application behavior remain generated by website code.

Schema expansion fills missing fields from defaults without replacing explicitly empty lists or
strings. Legacy published pages therefore keep their galleries/profiles when new fields are added.
Menus support empty child lists safely. Model editorial templates may use {modelName} to avoid
duplicating a model name. External form fields/logic remain owned by the existing provider;
staff can toggle availability and contact wording without editing integration secrets.

Both repositories must be reviewed/released together. Automated local checks do not replace
responsive visual checks, staff acceptance or verifying publication on the live website.

## D-017 · 2026-12-16 · Restore the original visual pages while retaining newer CMS safeguards

The maintainer preferred the drag-and-drop approach in `ba0f0f4` and explicitly selected:
"Restore drag-and-drop editing while keeping home models, approvals and bug fixes."
Fetched `origin/dev-kev` is `a14cda5` and contains no website-builder commits. The original builder
is on the page-builder branch; `a1a0149` moved its ten built-in pages to content forms.

Restore Home and the nine original service templates as visual drafts without reverting the
later model/workflow commits. Keep the other content editors and shared settings. Show visual
pages first and label the separate content-editor tab so users know which editor opens.

The explicit `site-pages:restore-visual` command archives the old form draft with its editor kind,
increments the editor version and does not change the published snapshot. Public API format is
derived from the published snapshot, allowing a visual draft alongside published form content.
History can restore either draft format without changing the current public version. Imports and
repeated restoration leave existing visual drafts intact. No production database is converted here.

The matching website restores builder rendering on those ten routes and retains current content
fallbacks. Model placeholders also fill builder metadata, preventing the restored seed's pricing
or model-count wording from becoming another fixed copy. This is a focused reversal of the editor
choice, not a rollback of the four later CMS commits or a change to dev-kev/main.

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
