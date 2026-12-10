<?php

namespace App\Models;

use App\Jobs\RebuildStaticSite;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class BlogPost extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUSES = [self::STATUS_DRAFT, self::STATUS_PUBLISHED];

    protected $attributes = [
        'status' => self::STATUS_DRAFT,
    ];

    protected $fillable = [
        'title',
        'slug',
        'excerpt',
        'body',
        'cover_media_id',
        'blog_category_id',
        'tags',
        'seo_title',
        'seo_description',
        'author_user_id',
    ];

    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'published_at' => 'datetime',
        ];
    }

    /**
     * Posts the public feed may show: published, with a publish time that has arrived.
     *
     * @param  Builder<BlogPost>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('status', self::STATUS_PUBLISHED)
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now());
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    /**
     * Publishing stamps published_at the first time only, so unpublish and republish keep the
     * original date. Unpublishing returns the post to draft.
     */
    public function setStatus(string $status): void
    {
        $this->status = $status;

        if ($status === self::STATUS_PUBLISHED && $this->published_at === null) {
            $this->published_at = now();
        }
    }

    /**
     * A slug that no other post uses, now or as an old address, built from $wanted (or the
     * title): "deck-tips", then "deck-tips-2", "deck-tips-3", ...
     */
    public static function uniqueSlug(string $wanted, ?int $ignoreId = null): string
    {
        $base = Str::limit(Str::slug($wanted), 110, '') ?: 'post';
        $slug = $base;

        for ($n = 2; static::slugTaken($slug, $ignoreId); $n++) {
            $slug = "{$base}-{$n}";
        }

        return $slug;
    }

    /**
     * Whether another post has this slug, or had it while published (a redirect still points there).
     */
    public static function slugTaken(string $slug, ?int $ignoreId = null): bool
    {
        return static::where('slug', $slug)->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))->exists()
            || BlogSlugRedirect::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('blog_post_id', '!=', $ignoreId))->exists();
    }

    /**
     * Keep the old address of a post that has been public, so it can redirect to the new one.
     * Taking back one of its own old addresses removes that redirect.
     */
    public function recordSlugChange(?string $oldSlug): void
    {
        $this->redirects()->where('slug', $this->slug)->delete();

        if ($oldSlug === null || $oldSlug === $this->slug) {
            return;
        }

        BlogSlugRedirect::updateOrCreate(['slug' => $oldSlug], ['blog_post_id' => $this->id]);
    }

    /**
     * Ask the static site to rebuild once the surrounding transaction commits. The job is
     * unique for a minute, so a burst of saves sends one rebuild.
     */
    public static function notifySite(): void
    {
        RebuildStaticSite::dispatch()->afterCommit();
    }

    /**
     * @return BelongsTo<BlogCategory, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(BlogCategory::class, 'blog_category_id');
    }

    /**
     * @return BelongsTo<BlogMedia, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(BlogMedia::class, 'cover_media_id');
    }

    /**
     * @return HasMany<BlogSlugRedirect, $this>
     */
    public function redirects(): HasMany
    {
        return $this->hasMany(BlogSlugRedirect::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_user_id');
    }
}
