<?php

namespace App\Models;

use App\Jobs\RevalidateSitePages;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A website page edited in the internal app. `draft` is what the editor saves; `published` is
 * what the public API serves. A builder page (FEAT-014) holds Puck data:
 * {"root": {"props": {...}}, "content": [{"type": "...", "props": {...}}]}. A content page
 * (FEAT-018) is one of the website's own pages with its design locked, and holds
 * {"values": {...}} as defined in resources/site-content.
 */
class SitePage extends Model
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_CHANGED = 'changed';

    public const KIND_BUILDER = 'builder';

    public const KIND_CONTENT = 'content';

    protected $fillable = [
        'path',
        'kind',
        'title',
        'draft',
        'updated_by_user_id',
    ];

    protected $attributes = [
        'has_unpublished_changes' => false,
        'kind' => self::KIND_BUILDER,
    ];

    protected function casts(): array
    {
        return [
            'draft' => 'array',
            'published' => 'array',
            'has_unpublished_changes' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    /**
     * @param  Builder<SitePage>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->whereNotNull('published_at')->whereNotNull('published');
    }

    /** One of the website's own pages: only its text, photos and links are edited here. */
    public function isContent(): bool
    {
        return $this->kind === self::KIND_CONTENT;
    }

    /** Draft editor changes do not change the format already published to the website. */
    public function publishedKind(): string
    {
        return array_key_exists('values', $this->published ?? []) ? self::KIND_CONTENT : self::KIND_BUILDER;
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null && $this->published !== null;
    }

    /** Draft (never published), Published (live matches the draft), or Changed (draft ahead of live). */
    public function status(): string
    {
        return match (true) {
            ! $this->isPublished() => self::STATUS_DRAFT,
            $this->has_unpublished_changes => self::STATUS_CHANGED,
            default => self::STATUS_PUBLISHED,
        };
    }

    /** Copy the draft over the live version. */
    public function publish(): void
    {
        $this->published = $this->draft;
        $this->published_at = now();
        $this->has_unpublished_changes = false;
        $this->save();
    }

    public function unpublish(): void
    {
        $this->published = null;
        $this->published_at = null;
        $this->has_unpublished_changes = false;
        $this->save();
    }

    /** An empty page with its title filled in, the starting point for a new draft. */
    public static function emptyData(string $title): array
    {
        return [
            'root' => ['props' => ['title' => $title, 'seoTitle' => '', 'seoDescription' => '']],
            'content' => [],
        ];
    }

    /**
     * Ask the website to refresh these addresses once the transaction commits.
     *
     * @param  list<string>  $paths
     */
    public static function notifySite(array $paths): void
    {
        foreach (array_chunk(array_values(array_unique($paths)), 20) as $batch) {
            RevalidateSitePages::dispatch($batch, ['site-pages'])->afterCommit();
        }
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by_user_id');
    }
}
