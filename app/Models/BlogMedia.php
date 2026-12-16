<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * An image in the blog media library. Files sit on the private disk and are served by
 * BlogMediaController::show at /blog/media/{uuid}, so the deploy needs no storage link.
 */
class BlogMedia extends Model
{
    public const DISK = 'local';

    /**
     * Served renditions: /blog/media/{uuid}/{size} => [path column, content type]. The WebP ones
     * (FEAT-017) are smaller; JPEG stays for anything that cannot show WebP.
     */
    public const SIZES = [
        'full' => ['path', 'image/jpeg'],
        'thumb' => ['thumb_path', 'image/jpeg'],
        'webp' => ['webp_path', 'image/webp'],
        'thumb-webp' => ['webp_thumb_path', 'image/webp'],
    ];

    protected $table = 'blog_media';

    protected $fillable = [
        'uuid',
        'path',
        'thumb_path',
        'webp_path',
        'webp_thumb_path',
        'original_name',
        'alt',
        'width',
        'height',
        'size_bytes',
        'uploaded_by_user_id',
    ];

    protected static function booted(): void
    {
        static::deleted(function (BlogMedia $media) {
            Storage::disk(self::DISK)->delete(array_filter([
                $media->path, $media->thumb_path, $media->webp_path, $media->webp_thumb_path,
            ]));
        });
    }

    /**
     * Site-relative address. Post bodies store this form so they survive an APP_URL change;
     * the feed turns it into an absolute URL.
     */
    public function relativeUrl(string $size = 'full'): string
    {
        return route('blog.media', ['uuid' => $this->uuid, 'size' => $size], false);
    }

    public function url(string $size = 'full'): string
    {
        return route('blog.media', ['uuid' => $this->uuid, 'size' => $size]);
    }

    public function hasWebp(): bool
    {
        return $this->webp_path !== null && $this->webp_thumb_path !== null;
    }

    /**
     * Whether a post (or only a published one) uses this image as its cover or inside its body.
     */
    public function isInUse(bool $publishedOnly = false): bool
    {
        return BlogPost::query()
            ->when($publishedOnly, fn ($q) => $q->published())
            ->where(fn ($q) => $q->where('cover_media_id', $this->id)
                ->orWhere('body', 'like', '%/blog/media/'.$this->uuid.'%'))
            ->exists();
    }

    /** Model photos in either a saved draft or a published record must remain available. */
    public function isUsedByHomeModel(): bool
    {
        $needle = '%"'.$this->uuid.'"%';

        return HomeModelDraft::whereRaw('CAST(payload AS TEXT) LIKE ?', [$needle])->exists() || HomeModel::query()
            ->where(fn ($q) => $q->whereRaw('CAST(image AS TEXT) LIKE ?', [$needle])
                ->orWhereRaw('CAST(floor_plan AS TEXT) LIKE ?', [$needle])
                ->orWhereRaw('CAST(gallery AS TEXT) LIKE ?', [$needle]))
            ->exists();
    }

    /** Pages keep separate draft and published snapshots; both must protect their photos. */
    public function sitePages(bool $publishedOnly = false): Builder
    {
        $needle = '%"'.$this->uuid.'"%';

        return SitePage::query()->when($publishedOnly, fn ($query) => $query->published())
            ->where(function ($query) use ($publishedOnly, $needle) {
                $query->whereRaw('CAST(published AS TEXT) LIKE ?', [$needle]);
                if (! $publishedOnly) {
                    $query->orWhereRaw('CAST(draft AS TEXT) LIKE ?', [$needle]);
                }
            });
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_user_id');
    }
}
