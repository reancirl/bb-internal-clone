<?php

namespace App\Console\Commands;

use App\Models\SitePage;
use App\Support\SiteContent;
use Illuminate\Console\Command;

/**
 * Adds the website's own pages whose text is edited with the design locked (FEAT-018), from
 * resources/site-content, filled with the text the website shows today. Nothing goes live: each
 * page is a draft until an admin publishes it. Pages that already exist are left alone, so running
 * it again is safe. Builder pages (FEAT-014) start blank; the website's own pages are never copied
 * into the builder, because their design stays in the website's code.
 */
class ImportSitePages extends Command
{
    protected $signature = 'site-pages:import {--path= : Import only this address, e.g. /services/eifs}';

    protected $description = 'Add the website\'s own pages for content editing with the design locked, as drafts (skips pages that already exist)';

    public function handle(): int
    {
        $created = 0;
        $skipped = 0;
        $failed = 0;

        foreach (SiteContent::definitions() as $path => $definition) {
            if ($this->option('path') && $this->option('path') !== $path) {
                continue;
            }
            $existing = SitePage::where('path', $path)->first();
            if ($existing) {
                if (! $existing->isContent()) {
                    $this->warn("$path is a page builder page; delete it to edit the website's own page here.");
                    $failed++;
                } else {
                    $this->line("$path already exists, left as it is.");
                    $skipped++;
                }

                continue;
            }

            SitePage::create([
                'path' => $path,
                'kind' => SitePage::KIND_CONTENT,
                'title' => $definition['title'],
                'draft' => ['values' => SiteContent::clean($definition, SiteContent::defaults($definition))],
            ]);
            $this->info("$path added for content editing (design locked).");
            $created++;
        }

        $this->newLine();
        $this->line("$created imported, $skipped already there, $failed failed.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
