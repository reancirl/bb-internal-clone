<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class LeadStage extends Model
{
    public $timestamps = false;

    protected $fillable = ['funnel', 'label', 'color', 'reporting_status', 'position', 'is_intake', 'tracks_turns', 'archived_at'];

    protected function casts(): array
    {
        return ['is_intake' => 'boolean', 'tracks_turns' => 'boolean', 'archived_at' => 'datetime'];
    }

    public static function active(): Builder
    {
        return self::query()->whereNull('archived_at')->orderBy('position')->orderBy('id');
    }

    public static function matching(string $funnel, string $status): ?self
    {
        $stages = self::active()->where('funnel', $funnel)->where('reporting_status', $status);

        if ($status === Lead::STATUS_NEW) {
            return $stages->where('is_intake', true)->first();
        }

        return $stages->where('legacy_key', $status)->first();
    }

    public static function lockConfiguration(): void
    {
        // The first seeded row remains available as a lock even after archival.
        self::query()->orderBy('id')->lockForUpdate()->firstOrFail();
    }
}
