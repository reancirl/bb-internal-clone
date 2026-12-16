<?php

namespace App\Console\Commands;

use App\Support\VisualPages;
use Illuminate\Console\Command;

class RestoreVisualPages extends Command
{
    protected $signature = 'site-pages:restore-visual {--path= : Restore only one supported page}';

    protected $description = 'Restore Home and nine service pages to visual drafts; archive content drafts and keep published pages unchanged';

    public function handle(): int
    {
        $seeds = VisualPages::seeds();
        $path = $this->option('path');
        if ($path && ! isset($seeds[$path])) {
            $this->error('That address has no original visual-builder template. No pages changed.');

            return self::FAILURE;
        }
        foreach ($seeds as $address => $seed) {
            if (! $path || $path === $address) {
                $changed = VisualPages::restore($address, $seed);
                $this->info($address.($changed ? ' restored as a visual draft; previous content kept in history.' : ' already uses the visual builder; left unchanged.'));
            }
        }

        return self::SUCCESS;
    }
}
