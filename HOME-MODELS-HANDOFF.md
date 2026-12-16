# Home models: local integration handoff

**Main/CMS integration, 16 December:** internal work has moved onto `dev-kev` with the CMS updates
and `origin/main` combined. Other developers' incoming files are preserved exactly. The full backend
suite passes 485 tests / 3,479 assertions; TypeScript, CMS lint/style and both builds pass. CMS HTTP
checks now accept `CMS_REVIEW_INTERNAL_URL` / `CMS_REVIEW_WEBSITE_URL` for separate loopback test
servers. Merge checks use `cms-main-merge.sqlite` and 8102/3102, preserving published user content
on the shared review site. Website source and normal databases were not changed by this merge.

**Visual-editor restoration, 16 December:** Home and nine service pages are back in the drag-and-drop
builder. Home-model records, review/publication, revisions and bug fixes remain. Both repositories
use `fix/FEAT-014-restore-visual-editor`. Run `php artisan site-pages:restore-visual` in the intended
environment after applying existing CMS migrations; it archives old form drafts and leaves live
content unchanged until publication. The local review database was backed up before conversion.
The matching website must prefer published builder content on those ten routes. Current backend
verification is 442 tests / 3,102 assertions; both builds, TypeScript/lint and ten restored-page HTTP
checks pass. Other existing pages retain their clearly separated content editors.

As of 16 December 2026, the internal app and website use shared home-model records locally.
Implementation and automated checks are complete; visual acceptance and deployment remain open.
Both projects remain on `feat/FEAT-014-page-builder`. The internal home-model implementation was
committed as `ad09164` after the initial handoff. The six CMS fixes were committed by the maintainer
as `8549172`, and publishing/workflow changes as `bd86f6d`. The matching website changes remain
uncommitted; this session did not push or deploy anything. See `CMS-COVERAGE.md` for the
precise limits of editable content.

## Implemented

- Admin model management: name, collection, size, beds, baths, garage, starting price, description,
  features, main photo, floor plan, gallery with captions, order and visibility.
- Cornerstone total and available lot counts, validated so availability cannot exceed the total.
- Public `/api/home-models` feed and authenticated website refresh by the `home-models` cache tag.
- Website consumers: Home, Find a Home, Cornerstone, Models, Compare, Collections, Move-in Ready
  previews, Projects by Model, generic and six detailed model pages, related-model links on the
  completed Tie Hack project, Costs & Pricing, Budget Estimator, sitemap and builder figures.
- Existing six detailed layouts retained, using record-bound presentation functions and shared
  helpers. Their existing hero descriptions, main photos, floor plans, feature titles and gallery
  captions were carried into the initial records and matching built-in fallback data.
- The four older prototype models no longer supply the active comparison, collection or pricing
  tables. Their old detail URLs return 404; actual model aliases redirect to their canonical pages.

Model saves now create private drafts. Submit for review, then approve and publish; any admin may
review and publish, including the submitter. Editing a submitted draft requires review again.
History/restore and editor version checks protect saved content. CMS Activity records delivery
and retries. Lot counts and ordering remain explicit immediate changes.

Hidden means excluded from lists, counts, starting prices and sitemap;
direct model links remain public. Renaming an address now retains a redirect to its current record,
including chained renames and restoring an original address. A completed project's address cannot
be reused by a model.

## Corrections made during continuation

- Connected website consumers that still used hard-coded model information.
- Made image-use checks compatible with PostgreSQL JSON columns.
- Preserved cents in the feed and rejected fractional-cent input.
- Preserved gallery captions through importing, editing and publication.
- Kept an intentionally empty catalogue distinct from a failed API response.
- Rejected malformed/duplicate catalogue records before using the whole built-in fallback.
- Made bedroom and bathroom figures independent across all six detailed pages.
- Changed success messages to describe a requested refresh, rather than promise that it finished.
- Corrected feature-list validation while retaining support for blank form rows.
- Assigned FEAT-020 because FEAT-019 is already used on origin/main for Dev Board attachments.

## Verification and remaining checks

The current backend suite passes: **438 tests, 2,944 assertions** on SQLite. Website CMS tests: **10**.
Both builds and TypeScript checks, website-wide ESLint and targeted admin lint/style pass.
**65 local HTTP checks** pass (29 models, 20 CMS regressions, 16 expanded content connections),
plus **46 source-definition/fallback parity checks**. See `CMS-COVERAGE.md` for current coverage.
The HTTP checks use a separate `storage/app/cms-review.sqlite` database and local ports 8100/3100;
they edit and restore review records, without changing the normal local database.

The repeatable HTTP check is `node tests/Integration/HomeModelWebsiteCheck.mjs`, run from the
internal project root with those isolated servers running. The fixture account can be created by
`php tests/Support/CreateHomeModelReviewAdmin.php`, which refuses to run outside that SQLite review
database. Configure the review API's site URL as `http://127.0.0.1:3100`, the website's internal URL
as `http://127.0.0.1:8100`, both refresh secrets as `cms-local-review`, and the review queue as `sync`.
Use these settings only for the disposable review environment; do not replace normal `.env` files.

**15 December update:** the six high/medium CMS issues (BUG-020–BUG-025) were fixed. The backend
suite now passes **427 tests, 2,831 assertions**; website regression tests pass **10 tests**. Both
production builds pass. `node tests/Integration/CmsWebsiteCheck.mjs` passed **20** actual local
publishing checks covering image protection, image-description refresh, deliberate content
clearing, sitemap publication/unpublication, model descriptions and model-address redirects.
These tests use only the isolated review database and restore their fixtures afterward.
The existing `HomeModelWebsiteCheck.mjs` was also rerun after these fixes: **29** model/catalogue
workflow checks passed, for **49** successful local integration checks in this session.

The browser connection returned no available browsers. Therefore these are still required:

- Compare all six detailed layouts at desktop, tablet and phone widths, including galleries and FAQs.
- Use the actual admin screens to add, edit, reorder, hide and delete a disposable model.
- Use the media picker to replace a photo/floor plan, edit alt text and reorder gallery photos.
- Check the interactive lot map, image zoom and filters on touch and mouse devices.
- Confirm imported collection headings and any previously published editorial copy remain suitable.

The prior lead-conversion TypeScript error and website-wide header/zoom lint issues were fixed.
Do not mark the full CMS release or its visual acceptance complete on the basis of HTTP checks.

## Deployment prerequisites

Review and release both repositories together. This change has not been merged into main.

1. Install dependencies and build each project using its existing deployment process.
2. Run `php artisan migrate` in the internal app.
   The fixes add `2026_12_15_000001_create_home_model_slug_redirects_table.php`; release the matching
   website feed/parser changes together. Also run `2026_12_15_000002_add_cms_publishing_workflow.php`
   to add drafts, revisions, editor versions and refresh tracking. Existing models stay published.
   Run `php artisan site-pages:import` to add missing editors/settings without overwriting edits.
   Website refresh must allow the `site-pages` tag as well
   as `home-models`.
3. Run `php artisan home-models:import` for initial catalogue setup. It preserves existing records
   and lot settings; it can recreate missing seed models, so do not routinely rerun it after staff
   deliberately delete models. Previously imported rows are not overwritten with revised seed copy.
4. Set the internal app's `STATIC_SITE_URL` and `STATIC_SITE_REVALIDATE_SECRET`.
5. Set the website's `INTERNAL_API_URL` and matching `SITE_REVALIDATE_SECRET`.
6. Run the normal internal queue worker so refresh jobs are delivered and retried.
7. Verify an approved update on the deployed website and complete staff acceptance testing.

The website caches the feed for an hour and refreshes it on the model tag. If the API is unavailable
or invalid, it can show the built-in catalogue; this keeps pages working but can show older values.
It is a fallback, not a guarantee that every page always displays the latest price during an outage.

`NEXT_DIST_DIR=.next-cms-review` was used for isolated website builds so the normal preview build
was not overwritten. It is optional and should be unset for normal deployment.
