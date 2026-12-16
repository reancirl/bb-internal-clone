<?php

namespace App\Console\Commands;

use App\Models\SitePage;
use App\Support\SiteContent;
use App\Support\VisualPages;
use Illuminate\Console\Command;

/**
 * Adds Home and nine service pages as visual-builder drafts, plus content editors for the
 * other defined pages. Existing pages are kept. Use site-pages:restore-visual explicitly to
 * convert an existing form editor while retaining its old draft and published snapshot.
 */
class ImportSitePages extends Command
{
    protected $signature = 'site-pages:import {--path= : Import only this address, e.g. /services/eifs}';

    protected $description = 'Import visual-builder templates and content editors as drafts; keep existing pages unchanged';

    public function handle(): int
    {
        $created = 0;
        $skipped = 0;
        $failed = 0;

        $visual = VisualPages::seeds();
        foreach (SiteContent::definitions() as $path => $definition) {
            if ($this->option('path') && $this->option('path') !== $path) {
                continue;
            }
            $existing = SitePage::where('path', $path)->first();
            if ($existing) {
                $this->line("$path already exists, left as it is.");
                $skipped++;

                continue;
            }

            SitePage::create([
                'path' => $path,
                'kind' => isset($visual[$path]) ? SitePage::KIND_BUILDER : SitePage::KIND_CONTENT,
                'title' => $definition['title'],
                'draft' => $visual[$path] ?? ['values' => SiteContent::clean($definition, SiteContent::defaults($definition))],
            ]);
            $this->info($path.(isset($visual[$path]) ? ' added for drag-and-drop editing.' : ' added for content editing.'));
            $created++;
        }

        $this->newLine();
        $this->line("$created imported, $skipped already there, $failed failed.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
