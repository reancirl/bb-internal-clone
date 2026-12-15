<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Http;

/**
 * Tells the website to refresh specific pages after a publish (FEAT-014). The site is Next.js
 * with incremental regeneration, so it refreshes the named paths instead of rebuilding whole.
 * Tags refresh every page that used that data, such as 'home-models' (FEAT-020).
 * Does nothing until STATIC_SITE_URL and STATIC_SITE_REVALIDATE_SECRET are set.
 */
class RevalidateSitePages implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $backoff = 30;

    /**
     * @param  list<string>  $paths
     * @param  list<string>  $tags
     */
    public function __construct(public array $paths, public array $tags = []) {}

    public function handle(): void
    {
        $url = rtrim((string) config('services.static_site.url'), '/');
        $secret = config('services.static_site.revalidate_secret');

        if ($url === '' || ! $secret || ($this->paths === [] && $this->tags === [])) {
            return;
        }

        $body = $this->tags === [] ? ['paths' => $this->paths] : ['paths' => $this->paths, 'tags' => $this->tags];

        Http::timeout(15)
            ->withToken($secret)
            ->post($url.'/api/revalidate', $body)
            ->throw();
    }
}
