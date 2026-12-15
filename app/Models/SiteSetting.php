<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A small website figure kept here rather than in the website's code (FEAT-020), such as the
 * Cornerstone Estates lot counts. One row per key; the value is JSON.
 *
 * @property string $key
 * @property mixed $value
 */
class SiteSetting extends Model
{
    public const CORNERSTONE_LOTS = 'cornerstone_lots';

    protected $fillable = ['key', 'value'];

    protected function casts(): array
    {
        return ['value' => 'json'];
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        return self::where('key', $key)->first()?->value ?? $default;
    }

    public static function put(string $key, mixed $value): void
    {
        self::updateOrCreate(['key' => $key], ['value' => $value]);
    }

    /** @return array{total: int, available: int} */
    public static function cornerstoneLots(): array
    {
        $lots = self::get(self::CORNERSTONE_LOTS);

        return [
            'total' => (int) ($lots['total'] ?? 0),
            'available' => (int) ($lots['available'] ?? 0),
        ];
    }
}
