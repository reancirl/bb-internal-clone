<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A card on the admin dev board: development work moved across the board's columns.
 */
class DevTask extends Model
{
    public const PRIORITIES = ['low', 'medium', 'high'];

    protected $attributes = [
        'priority' => 'medium',
    ];

    protected $fillable = [
        'title',
        'description',
        'priority',
        'assigned_to_user_id',
        'created_by_user_id',
        'due_date',
    ];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'completed_at' => 'datetime',
        ];
    }

    /**
     * Puts the task in a column. Entering a column that marks done stamps completed_at (moving
     * between two such columns keeps the first stamp); any other column clears it.
     */
    public function moveTo(DevBoardColumn $column): void
    {
        $this->dev_board_column_id = $column->id;

        if (! $column->marks_done) {
            $this->completed_at = null;
        } elseif ($this->completed_at === null) {
            $this->completed_at = now();
        }
    }

    /**
     * @return BelongsTo<DevBoardColumn, $this>
     */
    public function column(): BelongsTo
    {
        return $this->belongsTo(DevBoardColumn::class, 'dev_board_column_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_user_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }
}
