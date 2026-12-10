<?php

namespace App\Http\Controllers;

use App\Models\BlogCategory;
use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Support\BlogFeed;
use App\Support\BlogHtml;
use App\Support\BlogMediaStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin blog editor (FEAT-010). Posts are written here and read by the public website through
 * Api\BlogController and the RSS feed.
 */
class BlogPostController extends Controller
{
    /** Images the editor's picker loads at a time, and at most. */
    public const PICKER_STEP = 60;

    private const PICKER_MAX = 2000;

    public function index(Request $request): Response
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(BlogPost::STATUSES)],
            'category' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', Rule::in([10, 20, 30])],
            'page' => ['nullable', 'integer', 'min:1'], // BUG-017
        ]);
        $search = trim($filters['search'] ?? '');
        $perPage = (int) ($filters['per_page'] ?? 10);

        $posts = BlogPost::query()
            ->with(['category:id,name', 'cover:id,uuid'])
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->whereLike('title', $search)
                ->orWhereLike('excerpt', $search)))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['category'] ?? null, fn ($q, $id) => $q->where('blog_category_id', $id))
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (BlogPost $post) => [
                'id' => $post->id,
                'title' => $post->title,
                'slug' => $post->slug,
                'status' => $post->status,
                'published_at' => $post->published_at?->toIso8601String(),
                'updated_at' => $post->updated_at?->toIso8601String(),
                'category' => $post->category?->name,
                'cover_thumb_url' => $post->cover?->relativeUrl('thumb'),
            ]);

        return Inertia::render('admin/blog/index', [
            'posts' => $posts,
            'filters' => [
                'search' => $search,
                'status' => $filters['status'] ?? null,
                'category' => isset($filters['category']) ? (int) $filters['category'] : null,
                'per_page' => $perPage,
            ],
            'categories' => BlogCategory::withCount('posts')->orderBy('name')->get(['id', 'name', 'slug']),
        ]);
    }

    public function create(Request $request): Response
    {
        return $this->editor($request, null);
    }

    public function store(Request $request): RedirectResponse
    {
        $post = new BlogPost(['author_user_id' => $request->user()->id]);
        $this->save($request, $post);

        return to_route('admin.blog.posts.edit', $post)
            ->with('success', $post->isPublished() ? 'Post published.' : 'Draft saved.');
    }

    public function edit(Request $request, BlogPost $post): Response
    {
        return $this->editor($request, $post);
    }

    public function update(Request $request, BlogPost $post): RedirectResponse
    {
        $wasPublished = $post->isPublished();
        $this->save($request, $post);

        $message = match (true) {
            ! $wasPublished && $post->isPublished() => 'Post published.',
            $wasPublished && ! $post->isPublished() => 'Post unpublished. It is a draft again.',
            default => 'Post saved.',
        };

        return back()->with('success', $message);
    }

    public function destroy(BlogPost $post): RedirectResponse
    {
        $wasPublished = $post->isPublished();
        $post->delete();

        if ($wasPublished) {
            BlogPost::notifySite();
        }

        return to_route('admin.blog.posts.index')->with('success', 'Post deleted.');
    }

    public function preview(BlogPost $post): Response
    {
        $post->load(['category:id,name', 'cover']);

        return Inertia::render('admin/blog/preview', [
            'post' => [
                ...$this->payload($post),
                'category' => $post->category?->name,
                'cover' => $post->cover ? [
                    'url' => $post->cover->relativeUrl(),
                    'alt' => $post->cover->alt,
                ] : null,
            ],
        ]);
    }

    private function save(Request $request, BlogPost $post): void
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:120', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
                Rule::unique('blog_posts', 'slug')->ignore($post->id),
                Rule::unique('blog_slug_redirects', 'slug')->where(fn ($q) => $q->where('blog_post_id', '!=', $post->id ?? 0))],
            'excerpt' => ['nullable', 'string', 'max:500'],
            'body' => ['nullable', 'string', 'max:'.BlogHtml::MAX_LENGTH],
            'cover_media_id' => ['nullable', 'integer', 'exists:blog_media,id'],
            'blog_category_id' => ['nullable', 'integer', 'exists:blog_categories,id'],
            'tags' => ['nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:40', 'distinct'],
            'seo_title' => ['nullable', 'string', 'max:70'],
            'seo_description' => ['nullable', 'string', 'max:160'],
            'status' => ['required', Rule::in(BlogPost::STATUSES)],
        ], [
            'slug.regex' => 'Use lowercase letters, numbers, and single hyphens only.',
            'slug.unique' => 'Another post uses this address, or used it before. Pick a different one.',
        ]);

        $body = BlogHtml::fillImageAlts(BlogHtml::sanitize($data['body'] ?? null));

        if ($data['status'] === BlogPost::STATUS_PUBLISHED && $body === null) {
            throw ValidationException::withMessages(['body' => 'Write the post before publishing it.']);
        }

        $wasPublished = $post->exists && $post->getOriginal('status') === BlogPost::STATUS_PUBLISHED;
        $tags = array_values(array_filter(array_map('trim', $data['tags'] ?? []), fn ($tag) => $tag !== ''));

        // A post that has been public keeps its old address as a redirect (FEAT-015).
        $oldSlug = $post->exists && $post->getOriginal('published_at') !== null ? $post->getOriginal('slug') : null;

        $post->fill([
            ...collect($data)->except(['slug', 'status', 'body', 'tags'])->all(),
            'body' => $body,
            'tags' => $tags === [] ? null : $tags,
            'slug' => BlogPost::uniqueSlug(($data['slug'] ?? '') ?: $data['title'], $post->id),
        ]);
        $post->setStatus($data['status']);

        DB::transaction(function () use ($post, $oldSlug) {
            $post->save();
            $post->recordSlugChange($oldSlug);
        });

        if ($post->isPublished() || $wasPublished) {
            BlogPost::notifySite();
        }
    }

    private function editor(Request $request, ?BlogPost $post): Response
    {
        // The picker shows the newest images and asks for more in steps (BUG-015).
        $mediaLimit = (int) ($request->validate([
            'media_limit' => ['nullable', 'integer', 'min:1', 'max:'.self::PICKER_MAX],
        ])['media_limit'] ?? self::PICKER_STEP);

        $post?->load('cover');

        return Inertia::render('admin/blog/edit', [
            'post' => $post ? [
                ...$this->payload($post),
                'cover' => $post->cover ? BlogMediaController::payload($post->cover) : null,
                'public_url' => BlogFeed::postUrl($post),
                'old_slugs' => $post->redirects()->latest('id')->pluck('slug'),
            ] : null,
            'categories' => BlogCategory::orderBy('name')->get(['id', 'name']),
            'uploadLimits' => BlogMediaStorage::limits(),
            // Loaded only when the image picker opens (partial reload of `media` and `mediaTotal`).
            'media' => Inertia::optional(fn () => BlogMedia::latest('id')
                ->limit($mediaLimit)
                ->get()
                ->map(fn (BlogMedia $media) => BlogMediaController::payload($media))),
            'mediaTotal' => Inertia::optional(fn () => BlogMedia::count()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(BlogPost $post): array
    {
        return [
            'id' => $post->id,
            'title' => $post->title,
            'slug' => $post->slug,
            'excerpt' => $post->excerpt,
            'body' => $post->body,
            'cover_media_id' => $post->cover_media_id,
            'blog_category_id' => $post->blog_category_id,
            'tags' => $post->tags ?? [],
            'seo_title' => $post->seo_title,
            'seo_description' => $post->seo_description,
            'status' => $post->status,
            'published_at' => $post->published_at?->toIso8601String(),
            'updated_at' => $post->updated_at?->toIso8601String(),
        ];
    }
}
