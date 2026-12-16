<?php

namespace App\Jobs;

use App\Models\SiteRefresh;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Tells the website to refresh specific pages after a publish (FEAT-014). The site is Next.js
 * with incremental regeneration, so it refreshes the named paths instead of rebuilding whole.
 * Tags refresh every page that used that data, such as 'home-models' (FEAT-020).
 * Missing configuration is recorded for admins to resolve and retry.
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
    public ?int $refreshId = null;

    public function __construct(public array $paths, public array $tags = [], ?int $refreshId = null)
    {
        $this->refreshId = $refreshId ?? SiteRefresh::create(['paths' => $paths, 'tags' => $tags, 'state' => 'queued', 'requested_by_user_id' => auth()->id()])->id;
    }

    public function handle(): void
    {
        $refresh = $this->refreshId ? SiteRefresh::find($this->refreshId) : null;
        $refresh ??= SiteRefresh::create(['paths' => $this->paths, 'tags' => $this->tags, 'state' => 'queued']);
        $this->refreshId = $refresh->id;
        $url = rtrim((string) config('services.static_site.url'), '/');
        $secret = config('services.static_site.revalidate_secret');

        if ($url === '' || ! $secret || ($this->paths === [] && $this->tags === [])) {
            $refresh->update(['state' => 'unconfigured', 'last_error' => 'Website connection is not configured, or there is no content to refresh.']);

            return;
        }

        $body = $this->tags === [] ? ['paths' => $this->paths] : ['paths' => $this->paths, 'tags' => $this->tags];

        $refresh->update(['state' => 'running', 'attempts' => $refresh->attempts + 1, 'last_error' => null]);
        try {
            Http::timeout(15)->withToken($secret)->post($url.'/api/revalidate', $body)->throw();
            $refresh->update(['state' => 'delivered', 'delivered_at' => now(), 'last_error' => null]);
        } catch (Throwable $exception) {
            $refresh->update(['state' => 'retrying', 'last_error' => $this->errorMessage($exception)]);
            throw $exception;
        }
    }

    public function failed(?Throwable $exception): void
    {
        if ($this->refreshId) {
            SiteRefresh::whereKey($this->refreshId)->update(['state' => 'failed', 'last_error' => $this->errorMessage($exception)]);
        }
    }

    private function errorMessage(?Throwable $exception): string
    {
        return $exception instanceof RequestException ? 'Website returned HTTP '.$exception->response->status().'. Check the website and retry.' : 'Could not contact the website. Check its URL, connection and queue worker, then retry.';
    }
}
