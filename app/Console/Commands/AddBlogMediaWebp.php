<?php

namespace App\Console\Commands;

use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Support\BlogMediaStorage;
use Illuminate\Console\Command;
use Throwable;

/**
 * One-off backfill for FEAT-017: images uploaded before WebP renditions existed get them. Safe to
 * run again; converted images are skipped.
 */
class AddBlogMediaWebp extends Command
{
    protected $signature = 'blog:media-webp';

    protected $description = 'Create WebP versions of blog media library images that do not have them yet';

    public function handle(): int
    {
        $done = 0;
        $failed = 0;

        BlogMedia::query()
            ->where(fn ($q) => $q->whereNull('webp_path')->orWhereNull('webp_thumb_path'))
            ->lazyById()
            ->each(function (BlogMedia $media) use (&$done, &$failed) {
                try {
                    BlogMediaStorage::addWebp($media);
                    $done++;
                } catch (Throwable $e) {
                    $failed++;
                    $this->warn("Image {$media->id} ({$media->original_name}): {$e->getMessage()}");
                }
            });

        if ($done > 0) {
            BlogPost::notifySite(); // the feed now offers the WebP versions
        }

        $this->info("{$done} image(s) converted, {$failed} failed.");

        return $failed === 0 ? self::SUCCESS : self::FAILURE;
    }
}
