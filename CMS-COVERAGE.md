# CMS coverage and testing status — 16 December 2026

**Current integration:** internal work is on `dev-kev`, combining the CMS updates with `origin/main`
(`b49f64e`). Full backend checks now pass 485 tests / 3,479 assertions. Incoming non-CMS feature
files are preserved exactly from main. CMS merge checks use a separate database and ports 8102/3102
to preserve staff-published content on 8100/3100. The website source/branch is unchanged by this merge.
All 75 CMS HTTP checks pass on that setup, plus two loopback test-target guard tests. Only CMS test
isolation and request-normalization assertions needed fixes; no application regression was found.

The internal admin and website are connected locally. Following the maintainer's decision to
restore the earlier visual approach, there are **10 drag-and-drop pages, 35 content-editor pages
and Website Settings**, alongside home-model records and the builder for additional pages.
Home and nine service pages use the visual canvas from `ba0f0f4`, with the newer model approval,
revision-history and bug fixes retained. The page list opens on Drag-and-drop pages; form editors
are on the separate Content editors tab. Community/location profiles remain under Communities.

Run `php artisan site-pages:restore-visual` after migrating an existing installation to convert
the original ten form editors. The command archives each old draft in revision history and leaves
the published snapshot unchanged until a visual draft is published. Repeating it keeps existing
visual edits. `site-pages:import` seeds visual drafts on a new installation and skips existing rows.
The website must be released with the matching visual-page rendering changes.

The internal restoration is recorded on `fix/FEAT-014-restore-visual-editor`; matching website
changes remain in its working tree alongside the earlier CMS work. Nothing was pushed or deployed.
Visual desktop/tablet/phone checks and staff acceptance remain open.

| Area | What staff can change | What stays in website code |
| --- | --- | --- |
| Home and nine original service pages | Drag/reorder sections and widgets, edit block fields, save drafts, publish/unpublish and restore revisions | Available widget implementations and shared site design |
| Existing content pages | Exposed headings, wording, photos, links, buttons, FAQs and lists; save drafts, publish and unpublish | Layout, styling, animations, supported components and some generated/interface labels |
| Home-model records | Name, collection, price, size, beds, baths, garage, description, features, main photo, floor plan, gallery/captions, visibility and order | Presentation rules and factual summaries generated from those records |
| Six detailed model pages | Separate page-wording editors, links, optional search wording and exterior illustrations/finish-option wording where present | Design, generated model facts/FAQs and some supporting feature descriptions |
| Gallery | Collections, titles, categories, photos, image descriptions, dimensions, grouping and cover selection | Filter/gallery interaction and visual layout |
| Communities and location guides | Add/remove profiles, addresses, names, photos, introductions, highlights, building information and local guidance | Page templates and generated navigation/search labels; renaming a community does not create redirects |
| Completed Tie Hack project | Historical specifications, story, project photos, floor-plan illustrations, links, search wording and personalization visibility | Layout and interactive behavior; historical project facts remain separate from current model facts |
| Cornerstone Estates | Page content, lot totals/availability, map artwork, landmark photos/labels/positions, and drive-time summaries | Interactive map behavior and baked-in text within artwork; individual lot sales are not tracked |
| Shared site settings | Logo, brand/legal name, phone, email, address, office hours, directions link, navigation and submenus, footer wording/social/legal links and default search wording | Rendering, icons and global styling |
| Contact form | Contact heading, availability toggle and unavailable message | Provider-owned fields, submissions, credentials and integration logic |
| Additional pages | Supported builder sections, columns, widgets and page addresses | Available widget implementations and shared site design |
| Tools, filters and redirect addresses | Exposed page wording | Calculations, submission logic, routing and other application behavior |

Every page element is not freely changeable. The CMS edits defined content fields while retaining
the site design. Model facts should be changed in Home Models; a detailed page's wording editor
does not create another price/specification record.

## Publishing and recovery

- Home-model saves now create private drafts. Submit for review, then approve and publish.
  **Any admin may review and publish, including the admin who submitted the draft.** Editing a
  submitted model returns it to draft. The previous published record stays on the website.
- New models stay out of the public feed until approved. Unpublishing removes them from the
  normal public feed; hiding only removes them from lists and keeps their direct page available.
- Pages and models keep revision history with author and action. Restoring creates a draft;
  it does not publish or change the current web address. Deleted library images prevent an unsafe
  restore and leave the current draft intact. History begins with this feature, not past activity.
- The current editors send version numbers. Stale saves/publishes are rejected with a reload
  message. Older clients may omit the version token for compatibility.
- CMS Activity shows queued, sending, delivered, retry scheduled, failed and unconfigured refreshes.
  Failed/unconfigured deliveries can be retried. Delivered means the website accepted the refresh;
  staff still need to open the page to confirm its appearance. A working queue worker is required.
- Draft and published media references protect library images from deletion. Model address history
  starts redirecting only after publication. Lot counts and model ordering remain explicit immediate
  updates rather than reviewed drafts.
- Missing new schema fields use defaults, preserving older published pages. Intentionally empty
  text/lists stay empty. Required fixed-layout image slots retain their fallback image when cleared.
- If the internal API is unavailable, the site can use built-in content/catalogue data. This may be
  older than the last published price; fallback is not a promise of current pricing during outages.

## Checks completed locally

- Full backend suite after visual restoration: **442 tests, 3,102 assertions**, SQLite, pass.
- Website CMS regression suite: **10 tests**, pass.
- Actual local HTTP checks: **65**, pass (29 models, 20 earlier CMS fixes, 16 expanded connections).
- Source-content parity: **46 definitions**, matching website fallback content.
- Visual restoration: all **10 pages** passed local editor/draft/publication checks against the website; model records were unchanged. Older HTTP results above are the earlier baseline.
- Both production builds, both TypeScript checks, website-wide ESLint, targeted admin ESLint,
  targeted Prettier/Pint and whitespace checks pass. The existing lead-conversion error-key typo
  and website header/zoom lint issues were corrected while completing these checks.

Earlier baseline checks used `storage/app/cms-review.sqlite` and ports 8100/3100. Merge checks use
`storage/app/cms-main-merge.sqlite` and 8102/3102 with `CMS_REVIEW_INTERNAL_URL` and
`CMS_REVIEW_WEBSITE_URL`. The normal database, shared review content and environment files were
not changed. HTTP checks restore their disposable fixtures.
The browser connector returned no available browsers; no visual acceptance is claimed.

## Still needed before release

1. Review the accumulated changes in both repositories and complete real admin-screen checks:
   save/submit/approve, concurrent edits, restore history, replace media and retry a delivery.
2. Check desktop, tablet and phone layouts, galleries, map/zoom, menus and the contact dialog.
3. Apply the new migration and import the content definitions using the established deployment
   process. `site-pages:import` adds missing editors without overwriting existing edits.
4. Release matching internal/website code, configure the shared connection and queue worker,
   then verify an approved edit on the live website.

Do not mark the full CMS release complete until those acceptance and deployment checks are done.
