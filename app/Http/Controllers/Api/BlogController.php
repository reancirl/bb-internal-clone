<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BlogCategory;
use App\Models\BlogPost;
use App\Models\BlogSlugRedirect;
use App\Support\BlogFeed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Public, read-only blog feed for the static website (FEAT-010). Published posts only; the site
 * reads it at build time. Throttled per IP by the 'api-blog' limiter.
 */
class BlogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:100'],
            'tag' => ['nullable', 'string', 'max:40'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $posts = BlogPost::published()
            ->with(['category:id,name,slug', 'cover'])
            ->when($filters['category'] ?? null, fn ($q, $slug) => $q->whereHas(
                'category', fn ($q) => $q->where('slug', $slug)
            ))
            ->when($filters['tag'] ?? null, fn ($q, $tag) => $q->whereJsonContains('tags', $tag))
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->paginate((int) ($filters['per_page'] ?? 20))
            ->withQueryString();

        return response()->json([
            'data' => $posts->getCollection()->map(fn (BlogPost $post) => BlogFeed::post($post))->values(),
            'meta' => [
                'current_page' => $posts->currentPage(),
                'last_page' => $posts->lastPage(),
                'per_page' => $posts->perPage(),
                'total' => $posts->total(),
            ],
        ]);
    }

    /**
     * One published post. An old address of a published post answers 301 with the current one,
     * in the Location header and in the body, so the site can redirect instead of showing 404.
     */
    public function show(string $slug): JsonResponse
    {
        $post = BlogPost::published()
            ->with(['category:id,name,slug', 'cover'])
            ->where('slug', $slug)
            ->first();

        if ($post) {
            return response()->json(['data' => BlogFeed::post($post, withBody: true)]);
        }

        $moved = BlogSlugRedirect::where('slug', $slug)
            ->whereHas('post', fn ($q) => $q->published())
            ->with('post:id,slug')
            ->firstOrFail()
            ->post;

        return response()->json(['redirect' => [
            'slug' => $moved->slug,
            'url' => BlogFeed::postUrl($moved),
        ]], 301, ['Location' => route('api.blog.posts.show', $moved->slug)]);
    }

    /**
     * Old post addresses and where they now live, for the site to build permanent redirects from.
     */
    public function redirects(): JsonResponse
    {
        $redirects = BlogSlugRedirect::query()
            ->whereHas('post', fn ($q) => $q->published())
            ->with('post:id,slug')
            ->orderBy('slug')
            ->get()
            ->map(fn (BlogSlugRedirect $redirect) => [
                'from' => '/blog/'.$redirect->slug,
                'to' => '/blog/'.$redirect->post->slug,
            ]);

        return response()->json(['data' => $redirects]);
    }

    public function categories(): JsonResponse
    {
        $categories = BlogCategory::query()
            ->withCount(['posts' => fn ($q) => $q->published()])
            ->orderBy('name')
            ->get()
            ->map(fn (BlogCategory $category) => [
                'name' => $category->name,
                'slug' => $category->slug,
                'post_count' => $category->posts_count,
            ]);

        return response()->json(['data' => $categories]);
    }
}
