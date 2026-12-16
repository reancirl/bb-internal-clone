<?php

namespace App\Console\Commands;

use App\Models\HomeModel;
use App\Models\SiteSetting;
use App\Support\HomeModels;
use App\Support\TakeoffCosting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Loads the website's home models and Cornerstone lot counts (FEAT-020) from
 * database/data/home-models.json, which was exported from the website's code
 * (bb_website_revamp src/lib/by-model.ts and src/lib/cornerstone.ts). Models that already exist,
 * matched by web address, and lot counts already saved are left alone, so running it again is safe.
 */
class ImportHomeModels extends Command
{
    protected $signature = 'home-models:import';

    protected $description = 'Add the website\'s home models and Cornerstone lot counts (skips ones that already exist)';

    public function handle(): int
    {
        $json = json_decode((string) file_get_contents(database_path('data/home-models.json')), true);
        if (! is_array($json) || ! is_array($json['models'] ?? null)) {
            $this->error('database/data/home-models.json is missing or not valid JSON.');

            return self::FAILURE;
        }

        $created = 0;
        $skipped = 0;
        $lotsCreated = false;

        DB::transaction(function () use ($json, &$created, &$skipped, &$lotsCreated) {
            foreach ($json['models'] as $item) {
                if (HomeModel::where('slug', $item['slug'])->exists()) {
                    $skipped++;

                    continue;
                }

                $image = fn ($value) => is_array($value) && ($value['src'] ?? '') !== ''
                    ? ['media' => '', 'src' => $value['src'], 'alt' => (string) ($value['alt'] ?? '')]
                    : null;

                HomeModel::create([
                    'slug' => $item['slug'],
                    'name' => $item['name'],
                    'collection' => $item['collection'] ?? null,
                    'sqft' => (int) $item['sqft'],
                    'beds' => $item['beds'] ?? null,
                    'baths' => $item['baths'] ?? null,
                    'garage' => $item['garage'] ?? null,
                    'price_from_cents' => isset($item['price_from']) ? TakeoffCosting::toCents((float) $item['price_from']) : null,
                    'description' => $item['description'] ?? null,
                    'features' => $item['features'] ?? [],
                    'image' => $image($item['image'] ?? null),
                    'floor_plan' => $image($item['floor_plan'] ?? null),
                    'gallery' => array_values(array_filter(array_map(
                        fn ($g) => ($i = $image($g)) ? [...$i, 'width' => $g['width'] ?? null, 'height' => $g['height'] ?? null, ...isset($g['caption']) ? ['caption' => $g['caption']] : []] : null,
                        $item['gallery'] ?? [],
                    ))),
                    'built_label' => $item['built_label'] ?? null,
                    'hidden' => (bool) ($item['hidden'] ?? false),
                    'sort_order' => HomeModel::nextSortOrder(),
                ]);
                $created++;
            }

            if (is_array($json['lots'] ?? null) && SiteSetting::where('key', SiteSetting::CORNERSTONE_LOTS)->doesntExist()) {
                SiteSetting::put(SiteSetting::CORNERSTONE_LOTS, [
                    'total' => (int) $json['lots']['total'],
                    'available' => (int) $json['lots']['available'],
                ]);
                $this->info('Cornerstone lot counts added.');
                $lotsCreated = true;
            }
        });

        if ($created > 0 || $lotsCreated) {
            HomeModels::notifySite();
        }

        $this->line("$created home models imported, $skipped already there.");

        return self::SUCCESS;
    }
}
