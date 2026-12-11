<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;

/**
 * Tells the website to refresh specific pages after a publish (FEAT-014). The site is Next.js
 * with incremental regeneration, so it refreshes the named paths instead of rebuilding whole.
 * Does nothing until STATIC_SITE_URL and STATIC_SITE_REVALIDATE_SECRET are set.
 */
class RevalidateSitePages implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 30;

    /**
     * @param  list<string>  $paths
     */
    public function __construct(public array $paths) {}

    public function handle(): void
    {
        $url = rtrim((string) config('services.static_site.url'), '/');
        $secret = config('services.static_site.revalidate_secret');

        if ($url === '' || ! $secret || $this->paths === []) {
            return;
        }

        Http::timeout(15)
            ->withToken($secret)
            ->post($url.'/api/revalidate', ['paths' => $this->paths])
            ->throw();
    }
}
