<?php

namespace App\Support;

use App\Models\SitePage;
use Illuminate\Support\Facades\DB;

final class VisualPages
{
    public static function seeds(): array
    {
        $seeds = [];
        foreach (glob(database_path('data/site-pages/*.json')) ?: [] as $file) {
            $seed = json_decode(file_get_contents($file), true, 64, JSON_THROW_ON_ERROR);
            $seeds[$seed['path']] = SitePageBlocks::clean(['root' => $seed['root'], 'content' => $seed['content']]);
        }

        return $seeds;
    }

    /** Preserve the old draft in history and the live snapshot until a visual draft is published. */
    public static function restore(string $path, array $seed): bool
    {
        return DB::transaction(function () use ($path, $seed) {
            $page = SitePage::where('path', $path)->lockForUpdate()->first();
            if ($page && ! $page->isContent()) {
                return false;
            }
            if (! $page) {
                SitePage::create(['path' => $path, 'kind' => SitePage::KIND_BUILDER, 'title' => $seed['root']['props']['title'], 'draft' => $seed]);

                return true;
            }
            CmsHistory::page($page, 'before_visual_restore');
            $page->forceFill(['kind' => SitePage::KIND_BUILDER, 'draft' => $seed, 'cms_version' => $page->cms_version + 1, 'has_unpublished_changes' => $page->isPublished()])->save();
            CmsHistory::page($page, 'restore_visual_builder');

            return true;
        });
    }
}
