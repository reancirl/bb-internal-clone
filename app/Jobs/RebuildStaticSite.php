<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;

/**
 * Calls the static site's build hook so published blog changes go live. Unique for a minute,
 * so several saves in a row trigger one build. Queued, so a slow host never blocks the editor.
 */
class RebuildStaticSite implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $uniqueFor = 60;

    public int $tries = 3;

    public int $backoff = 30;

    public function handle(): void
    {
        $hook = config('services.static_site.deploy_hook');

        if (! $hook) {
            return;
        }

        Http::timeout(15)->post($hook)->throw();
    }
}
