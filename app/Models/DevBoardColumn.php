<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A column on the dev board. Seeded as To Do, In Progress, For Testing, and Done; admins can add more.
 */
class DevBoardColumn extends Model
{
    public $timestamps = false;

    protected $fillable = ['label', 'color', 'position', 'marks_done'];

    protected function casts(): array
    {
        return ['marks_done' => 'boolean', 'position' => 'integer'];
    }

    public static function ordered(): Builder
    {
        return self::query()->orderBy('position')->orderBy('id');
    }

    /**
     * @return HasMany<DevTask, $this>
     */
    public function tasks(): HasMany
    {
        return $this->hasMany(DevTask::class);
    }
}
