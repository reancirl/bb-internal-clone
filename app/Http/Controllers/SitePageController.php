<?php

namespace App\Http\Controllers;

use App\Models\SitePage;
use App\Support\CmsHistory;
use App\Support\SiteContent;
use App\Support\SitePageBlocks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin page builder for the public website (FEAT-014), and the content editor for the website's
 * own pages with their design locked (FEAT-018). Saving stores the draft; publishing copies it to
 * the live version the website reads from /api/pages.
 */
class SitePageController extends Controller
{
    /** Lower-case words joined by hyphens, in segments: /, /about, /services/eifs. */
    public const PATH_PATTERN = '~^/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$~';

    public function index(): Response
    {
        $pages = SitePage::with('updatedBy:id,name')
            ->orderBy('path')
            ->get()
            ->map(fn (SitePage $page) => [
                'id' => $page->id,
                'path' => $page->path,
                'kind' => $page->kind,
                'title' => $page->title,
                'status' => $page->status(),
                'published_at' => $page->published_at?->toIso8601String(),
                'updated_at' => $page->updated_at?->toIso8601String(),
                'updated_by' => $page->updatedBy?->name,
            ]);

        return Inertia::render('admin/site-pages/index', [
            'pages' => $pages,
            'siteUrl' => $this->siteUrl(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge(['path' => self::normalizePath($request->input('path'))]);
        $validated = $request->validate([
            'path' => $this->pathRules(),
            'title' => ['required', 'string', 'max:150'],
        ]);

        $page = SitePage::create([
            'path' => $validated['path'],
            'title' => $validated['title'],
            'draft' => SitePage::emptyData($validated['title']),
            'updated_by_user_id' => $request->user()->id,
        ]);

        return to_route('admin.site-pages.edit', $page)->with('success', 'Page created. Add blocks from the left.');
    }

    public function edit(Request $request, SitePage $sitePage): Response
    {
        if ($sitePage->isContent()) {
            return $this->editContent($request, $sitePage);
        }

        return Inertia::render('admin/site-pages/edit', [
            'page' => [
                'version' => $sitePage->cms_version,
                'id' => $sitePage->id,
                'path' => $sitePage->path,
                'title' => $sitePage->title,
                'data' => $sitePage->draft,
                'status' => $sitePage->status(),
                'published_at' => $sitePage->published_at?->toIso8601String(),
                'updated_at' => $sitePage->updated_at?->toIso8601String(),
            ],
            'siteUrl' => $this->siteUrl(),
            ...BlogMediaController::pickerProps($request),
        ]);
    }

    /** Save the draft. The live page does not change until it is published. */
    public function update(Request $request, SitePage $sitePage): RedirectResponse
    {
        DB::transaction(fn () => $this->saveDraft($request, $sitePage));

        return back()->with('success', $sitePage->isPublished()
            ? 'Draft saved. Publish to update the website.'
            : 'Draft saved.');
    }

    /** Save the draft sent with the request, then make it live. */
    public function publish(Request $request, SitePage $sitePage): RedirectResponse
    {
        DB::transaction(function () use ($request, $sitePage) {
            $this->saveDraft($request, $sitePage);
            $sitePage->publish();
            CmsHistory::page($sitePage, 'publish');
            SitePage::notifySite([$sitePage->path]);
        });

        return back()->with('success', 'Page published.');
    }

    public function unpublish(Request $request, SitePage $sitePage): RedirectResponse
    {
        DB::transaction(function () use ($request, $sitePage) {
            CmsHistory::lock($request, $sitePage);
            $sitePage->unpublish();
            CmsHistory::page($sitePage, 'unpublish');
            SitePage::notifySite([$sitePage->path]);
        });

        return back()->with('success', 'Page unpublished. The website shows its built-in version again.');
    }

    /**
     * Move the page to another address. A published page moves at once, so both addresses
     * refresh. The title is edited in the page's own fields, with the rest of the draft.
     */
    public function updateSettings(Request $request, SitePage $sitePage): RedirectResponse
    {
        abort_if($sitePage->isContent(), 403, 'This page belongs to the website and keeps its address.');
        $request->merge(['path' => self::normalizePath($request->input('path'))]);
        $validated = $request->validate(['path' => $this->pathRules($sitePage)]);

        DB::transaction(function () use ($request, $sitePage, $validated) {
            CmsHistory::lock($request, $sitePage);
            $oldPath = $sitePage->path;
            $sitePage->path = $validated['path'];
            $sitePage->updated_by_user_id = $request->user()->id;
            $sitePage->save();
            CmsHistory::page($sitePage, 'change_address');

            if ($sitePage->isPublished() && $oldPath !== $sitePage->path) {
                SitePage::notifySite([$oldPath, $sitePage->path]);
            }
        });

        return back()->with('success', 'Address saved.');
    }

    public function destroy(SitePage $sitePage): RedirectResponse
    {
        abort_if($sitePage->isContent(), 403, 'This page belongs to the website and cannot be deleted. Unpublish it to show the built-in text.');
        DB::transaction(function () use ($sitePage) {
            if ($sitePage->isPublished()) {
                SitePage::notifySite([$sitePage->path]);
            }
            $sitePage->delete();
        });

        return to_route('admin.site-pages.index')->with('success', 'Page deleted.');
    }

    /** The form for one of the website's own pages: its sections and fields, filled with the draft. */
    private function editContent(Request $request, SitePage $sitePage): Response
    {
        $definition = SiteContent::definition($sitePage->path);
        abort_if($definition === null, 404, 'The website no longer defines this page.');

        return Inertia::render('admin/site-pages/content', [
            'page' => [
                'version' => $sitePage->cms_version,
                'id' => $sitePage->id,
                'path' => $sitePage->path,
                'title' => $sitePage->title,
                'values' => SiteContent::withDefaults($definition, $sitePage->draft['values'] ?? []),
                'status' => $sitePage->status(),
                'published_at' => $sitePage->published_at?->toIso8601String(),
                'updated_at' => $sitePage->updated_at?->toIso8601String(),
            ],
            'sections' => $definition['sections'],
            'defaults' => SiteContent::defaults($definition),
            'siteUrl' => $this->siteUrl(),
            ...BlogMediaController::pickerProps($request),
        ]);
    }

    private function saveDraft(Request $request, SitePage $sitePage): void
    {
        CmsHistory::lock($request, $sitePage);
        if ($sitePage->isContent()) {
            $definition = SiteContent::definition($sitePage->path);
            abort_if($definition === null, 404, 'The website no longer defines this page.');
            $request->validate(['values' => ['required', 'array']]);
            $sitePage->draft = ['values' => SiteContent::clean($definition, $request->input('values'))];
        } else {
            $request->validate(['data' => ['required', 'array']]);
            $data = SitePageBlocks::clean($request->input('data'));
            $sitePage->draft = $data;
            $sitePage->title = $data['root']['props']['title'];
        }

        $sitePage->updated_by_user_id = $request->user()->id;
        if ($sitePage->isPublished()) {
            $sitePage->has_unpublished_changes = true;
        }
        $sitePage->save();
        CmsHistory::page($sitePage, 'save_draft');
    }

    /**
     * @return list<mixed>
     */
    private function pathRules(?SitePage $page = null): array
    {
        return [
            'required', 'string', 'max:150', 'regex:'.self::PATH_PATTERN, Rule::unique('site_pages', 'path')->ignore($page),
            function (string $attribute, mixed $value, \Closure $fail) {
                if (is_string($value) && self::isReserved($value)) {
                    $fail('The website already has its own page at this address, and that page cannot be edited here yet. Choose another address.');
                }
            },
        ];
    }

    /** True when the website has a hand-written page at this address that does not read builder content. */
    public static function isReserved(string $path): bool
    {
        if (in_array($path, config('site_pages.reserved', []), true)) {
            return true;
        }

        return collect(config('site_pages.reserved_prefixes', []))->contains(fn (string $prefix) => str_starts_with($path, $prefix));
    }

    /** "Services/EIFS/" and "services/eifs" both become "/services/eifs". */
    public static function normalizePath(mixed $path): mixed
    {
        if (! is_string($path)) {
            return $path;
        }

        $path = strtolower(trim($path));

        return '/'.trim($path, '/');
    }

    private function siteUrl(): ?string
    {
        $url = rtrim((string) config('services.static_site.url'), '/');

        return $url === '' ? null : $url;
    }
}
