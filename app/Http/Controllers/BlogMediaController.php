<?php

namespace App\Http\Controllers;

use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Models\SitePage;
use App\Support\BlogMediaStorage;
use App\Support\HomeModels;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BlogMediaController extends Controller
{
    /** Images an editor's picker loads at a time, and at most (BUG-015). */
    public const PICKER_STEP = 60;

    private const PICKER_MAX = 2000;

    /**
     * Props for an editor page that opens the image picker: the upload limits, plus the newest
     * images and the library's size, loaded only when the picker asks for them (partial reload
     * of `media` and `mediaTotal`, with `media_limit` growing in steps).
     *
     * @return array<string, mixed>
     */
    public static function pickerProps(Request $request): array
    {
        $limit = (int) ($request->validate([
            'media_limit' => ['nullable', 'integer', 'min:1', 'max:'.self::PICKER_MAX],
        ])['media_limit'] ?? self::PICKER_STEP);

        return [
            'uploadLimits' => BlogMediaStorage::limits(),
            'media' => Inertia::optional(fn () => BlogMedia::latest('id')
                ->limit($limit)
                ->get()
                ->map(fn (BlogMedia $media) => self::payload($media))),
            'mediaTotal' => Inertia::optional(fn () => BlogMedia::count()),
        ];
    }

    public function index(Request $request): Response
    {
        $request->validate(['page' => ['nullable', 'integer', 'min:1']]);

        return Inertia::render('admin/blog/media', [
            'uploadLimits' => BlogMediaStorage::limits(),
            'media' => BlogMedia::latest('id')
                ->paginate(24)
                ->through(fn (BlogMedia $media) => self::payload($media)),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate(BlogMediaStorage::rules(), BlogMediaStorage::messages());

        $files = $request->file('files');

        // Check every file first, so a refused one does not leave the others half-uploaded.
        foreach ($files as $file) {
            BlogMediaStorage::assertDecodable($file);
        }

        foreach ($files as $file) {
            BlogMediaStorage::store($file, $request->user());
        }

        $count = count($files);

        return back()->with('success', $count === 1 ? 'Image uploaded.' : "{$count} images uploaded.");
    }

    public function update(Request $request, BlogMedia $media): RedirectResponse
    {
        $data = $request->validate(['alt' => ['nullable', 'string', 'max:255']]);
        $media->update(['alt' => $data['alt'] ?? null]);

        // The feed reads alt text from the library (FEAT-016), so the website shows the change after a rebuild.
        if ($media->wasChanged('alt') && $media->isInUse(publishedOnly: true)) {
            BlogPost::notifySite();
        }
        if ($media->wasChanged('alt') && $media->isUsedByHomeModel()) {
            HomeModels::notifySite();
        }
        if ($media->wasChanged('alt')) {
            $paths = $media->sitePages(publishedOnly: true)->pluck('path')->all();
            if ($paths !== []) {
                SitePage::notifySite($paths);
            }
        }

        return back()->with('success', 'Image details saved.');
    }

    public function destroy(BlogMedia $media): RedirectResponse
    {
        if ($media->isInUse()) {
            return back()->with('error', 'This image is used in a post. Remove it from the post first.');
        }
        if ($media->isUsedByHomeModel()) {
            return back()->with('error', 'This image is used by a home model. Remove it from the home model first.');
        }
        if ($media->sitePages()->exists()) {
            return back()->with('error', 'This image is used by a website page. Remove it from the page draft and published version first.');
        }

        $media->delete(); // model hook removes the files

        return back()->with('success', 'Image deleted.');
    }

    /**
     * Public: the website and post bodies load images from here. The uuid is the only handle.
     */
    public function show(string $uuid, string $size = 'full'): StreamedResponse
    {
        $media = BlogMedia::where('uuid', $uuid)->firstOrFail();
        [$column, $type] = BlogMedia::SIZES[$size];
        $path = $media->{$column};
        $disk = Storage::disk(BlogMedia::DISK);
        abort_unless($path !== null && $disk->exists($path), 404);

        // A uuid always names the same bytes, so the response never goes stale.
        return $disk->response($path, null, [
            'Content-Type' => $type,
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function payload(BlogMedia $media): array
    {
        return [
            'id' => $media->id,
            'uuid' => $media->uuid,
            'url' => $media->relativeUrl(),
            'thumb_url' => $media->relativeUrl('thumb'),
            'alt' => $media->alt,
            'width' => $media->width,
            'height' => $media->height,
            'original_name' => $media->original_name,
            'size_bytes' => $media->size_bytes,
            'created_at' => $media->created_at?->toIso8601String(),
        ];
    }
}
