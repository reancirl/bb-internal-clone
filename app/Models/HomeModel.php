<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A home model shown on the website (FEAT-020): The Outlaw, The Tie Hack and so on. The website
 * lists, counts and prices models from these records. Hidden models stay reachable by their own
 * address but are left out of lists, counts and starting prices.
 *
 * @property int $id
 * @property string $slug
 * @property string $name
 * @property ?string $collection
 * @property int $sqft
 * @property ?int $beds
 * @property ?int $baths
 * @property ?int $garage
 * @property ?int $price_from_cents
 * @property ?string $description
 * @property list<string> $features
 * @property ?array{media: string, src: string, alt: string} $image
 * @property ?array{media: string, src: string, alt: string} $floor_plan
 * @property list<array{media: string, src: string, alt: string, width: ?int, height: ?int, caption?: ?string}> $gallery
 * @property ?string $built_label
 * @property bool $hidden
 * @property int $sort_order
 */
class HomeModel extends Model
{
    protected static function booted(): void
    {
        static::updated(function (HomeModel $model) {
            if ((! $model->getOriginal('is_published') && ! $model->getOriginal('published_at')) || ! $model->wasChanged('slug')) {
                return;
            }
            HomeModelSlugRedirect::where('home_model_id', $model->id)->where('slug', $model->slug)->delete();
            HomeModelSlugRedirect::updateOrCreate(
                ['slug' => $model->getOriginal('slug')], ['home_model_id' => $model->id],
            );
        });
    }

    protected $fillable = [
        'slug', 'name', 'collection', 'sqft', 'beds', 'baths', 'garage', 'price_from_cents',
        'description', 'features', 'image', 'floor_plan', 'gallery', 'built_label', 'hidden', 'sort_order', 'is_published',
    ];

    protected function casts(): array
    {
        return [
            'sqft' => 'integer',
            'beds' => 'integer',
            'baths' => 'integer',
            'garage' => 'integer',
            'price_from_cents' => 'integer',
            'features' => 'array',
            'image' => 'array',
            'floor_plan' => 'array',
            'gallery' => 'array',
            'hidden' => 'boolean',
            'sort_order' => 'integer',
            'is_published' => 'boolean',
            'cms_version' => 'integer',
            'published_at' => 'datetime',
        ];
    }

    public function draftRecord(): HasOne
    {
        return $this->hasOne(HomeModelDraft::class);
    }

    public function scopePublished(Builder $query): void
    {
        $query->where('is_published', true);
    }

    /** @param  Builder<HomeModel>  $query */
    public function scopeOrdered(Builder $query): void
    {
        $query->orderBy('sort_order')->orderBy('id');
    }

    /** The next position at the end of the list. */
    public static function nextSortOrder(): int
    {
        return (int) self::max('sort_order') + 1;
    }
}
