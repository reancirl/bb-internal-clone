<?php

namespace App\Support;

use App\Jobs\RevalidateSitePages;
use App\Models\BlogMedia;
use App\Models\HomeModel;
use App\Models\HomeModelSlugRedirect;
use App\Models\SiteSetting;
use Illuminate\Support\Collection;

/**
 * The home models feed for the website (FEAT-020). Prices go out in whole dollars, the unit the
 * website shows; library images become their web addresses, with the library's description when
 * the model leaves the alt text blank.
 */
class HomeModels
{
    /** The cache tag the website reads models under; refreshing it updates every page using them. */
    public const SITE_TAG = 'home-models';

    /** @return array{models: list<array<string, mixed>>, lots: array{total: int, available: int}} */
    public static function feed(): array
    {
        $models = HomeModel::published()->ordered()->get();

        $uuids = [];
        foreach ($models as $model) {
            foreach ([$model->image, $model->floor_plan, ...($model->gallery ?? [])] as $image) {
                if (is_array($image) && ($image['media'] ?? '') !== '') {
                    $uuids[] = $image['media'];
                }
            }
        }
        $media = $uuids === [] ? collect() : BlogMedia::whereIn('uuid', array_unique($uuids))->get()->keyBy('uuid');

        return [
            'models' => $models->map(fn (HomeModel $model) => self::forFeed($model, $media))->values()->all(),
            'lots' => SiteSetting::cornerstoneLots(),
            'redirects' => HomeModelSlugRedirect::whereHas('homeModel', fn ($query) => $query->published())->with('homeModel:id,slug')->orderBy('slug')->get()
                ->map(fn ($redirect) => ['slug' => $redirect->slug, 'target' => $redirect->homeModel->slug])->all(),
        ];
    }

    /**
     * @param  Collection<string, BlogMedia>  $media
     * @return array<string, mixed>
     */
    public static function forFeed(HomeModel $model, Collection $media): array
    {
        return [
            'slug' => $model->slug,
            'name' => $model->name,
            'collection' => $model->collection,
            'sqft' => $model->sqft,
            'beds' => $model->beds,
            'baths' => $model->baths,
            'garage' => $model->garage,
            'priceFrom' => $model->price_from_cents === null ? null : $model->price_from_cents / 100,
            'description' => $model->description,
            'features' => array_values($model->features ?? []),
            'image' => SiteContent::resolveImage($model->image, $media),
            'floorPlan' => SiteContent::resolveImage($model->floor_plan, $media),
            'gallery' => collect($model->gallery ?? [])
                ->map(function (array $item) use ($media) {
                    $image = SiteContent::resolveImage($item, $media);
                    if ($image === null) {
                        return null;
                    }
                    $library = ($item['media'] ?? '') !== '' ? $media->get($item['media']) : null;

                    return [
                        ...$image,
                        'width' => (int) ($library?->width ?: ($item['width'] ?? 0)) ?: 1200,
                        'height' => (int) ($library?->height ?: ($item['height'] ?? 0)) ?: 800,
                        ...isset($item['caption']) ? ['caption' => $item['caption']] : [],
                    ];
                })
                ->filter()
                ->values()
                ->all(),
            'built' => $model->built_label ? ['label' => $model->built_label] : null,
            'hidden' => $model->hidden,
        ];
    }

    /** Tell the website its home models or lot counts changed. */
    public static function notifySite(): void
    {
        RevalidateSitePages::dispatch([], [self::SITE_TAG])->afterCommit();
    }
}
