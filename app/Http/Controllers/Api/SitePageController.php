<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Controllers\SitePageController as AdminSitePageController;
use App\Models\SitePage;
use App\Support\SiteContent;
use App\Support\SitePageBlocks;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public, read-only feed of published website pages (FEAT-014). The website asks for a page by
 * its address; a 404 means "no builder page here", and the site falls back to its built-in
 * version. Drafts and unpublished edits never appear. Throttled by the 'api-blog' limiter.
 */
class SitePageController extends Controller
{
    /** Every published page, for the website's sitemap and to know which addresses to ask for. */
    public function index(): JsonResponse
    {
        $pages = SitePage::published()
            ->orderBy('path')
            ->get(['path', 'kind', 'title', 'published', 'published_at'])
            ->map(fn (SitePage $page) => [
                'path' => $page->path,
                'kind' => $page->publishedKind(),
                'title' => $page->title,
                'updated_at' => $page->published_at?->toIso8601String(),
            ]);

        return response()->json(['data' => $pages]);
    }

    /** One published page: GET /api/page?path=/services/eifs */
    public function show(Request $request): JsonResponse
    {
        $request->merge(['path' => AdminSitePageController::normalizePath($request->query('path'))]);
        $validated = $request->validate([
            'path' => ['required', 'string', 'max:150', 'regex:'.AdminSitePageController::PATH_PATTERN],
        ]);

        $page = SitePage::published()->where('path', $validated['path'])->firstOrFail();

        // A content page (FEAT-018) sends its field values; the website keeps its own layout.
        if ($page->publishedKind() === SitePage::KIND_CONTENT) {
            $definition = SiteContent::definition($page->path);
            abort_if($definition === null, 404);

            return response()->json(['data' => [
                'path' => $page->path,
                'kind' => SitePage::KIND_CONTENT,
                'updated_at' => $page->published_at?->toIso8601String(),
                'title' => $page->title,
                'values' => SiteContent::forFeed($definition, $page->published['values'] ?? []),
            ]]);
        }

        return response()->json(['data' => [
            'path' => $page->path,
            'kind' => SitePage::KIND_BUILDER,
            'updated_at' => $page->published_at?->toIso8601String(),
            ...SitePageBlocks::forFeed($page->published),
        ]]);
    }
}
