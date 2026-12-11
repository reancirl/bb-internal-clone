<?php

namespace App\Console\Commands;

use App\Models\SitePage;
use App\Support\SitePageBlocks;
use Illuminate\Console\Command;
use Illuminate\Validation\ValidationException;

/**
 * Loads the website's current pages into the page builder as drafts (FEAT-014), so admins start
 * from today's content instead of a blank page. The files in database/data/site-pages were made
 * from the website's code (bb_website_revamp). Nothing goes live: each page is a draft until an
 * admin publishes it. Pages that already exist are left alone, so running it again is safe.
 */
class ImportSitePages extends Command
{
    protected $signature = 'site-pages:import {--path= : Import only this address, e.g. /services/eifs}';

    protected $description = 'Create page builder drafts from the website\'s current pages (skips pages that already exist)';

    public function handle(): int
    {
        $files = glob(database_path('data/site-pages/*.json')) ?: [];
        $created = 0;
        $skipped = 0;
        $failed = 0;

        foreach ($files as $file) {
            $json = json_decode((string) file_get_contents($file), true);
            $path = is_array($json) ? ($json['path'] ?? null) : null;

            if (! is_string($path)) {
                $this->warn(basename($file).': no address in the file.');
                $failed++;

                continue;
            }
            if ($this->option('path') && $this->option('path') !== $path) {
                continue;
            }
            if (SitePage::where('path', $path)->exists()) {
                $this->line("$path already exists, left as it is.");
                $skipped++;

                continue;
            }

            try {
                $data = SitePageBlocks::clean(['root' => $json['root'] ?? [], 'content' => $json['content'] ?? []]);
            } catch (ValidationException $e) {
                $this->warn("$path: ".implode(' ', array_slice($e->validator->errors()->all(), 0, 5)));
                $failed++;

                continue;
            }

            SitePage::create([
                'path' => $path,
                'title' => $data['root']['props']['title'],
                'draft' => $data,
            ]);
            $this->info("$path imported as a draft (".count($data['content']).' blocks).');
            $created++;
        }

        $this->newLine();
        $this->line("$created imported, $skipped already there, $failed failed.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
