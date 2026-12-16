<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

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

    protected static function booted(): void
    {
        // Go through Eloquent so every image's hook removes its file; the database cascade alone
        // would leave the files on disk. Deleting a comment deletes its images.
        static::deleting(function (DevTask $task) {
            $task->comments()->get()->each->delete();
            $task->images()->get()->each->delete();
        });

        // Then drop the task's folder, now empty, once the delete has committed.
        static::deleted(function (DevTask $task) {
            DB::afterCommit(fn () => Storage::disk(DevTaskImage::DISK)->deleteDirectory('dev-task-images/'.$task->id));
        });
    }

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

    /**
     * The task's own images. Images posted with a comment belong to the comment.
     *
     * @return HasMany<DevTaskImage, $this>
     */
    public function images(): HasMany
    {
        return $this->hasMany(DevTaskImage::class)->whereNull('dev_task_comment_id')->orderBy('id');
    }

    /**
     * Newest first.
     *
     * @return HasMany<DevTaskComment, $this>
     */
    public function comments(): HasMany
    {
        return $this->hasMany(DevTaskComment::class)->orderByDesc('id');
    }
}
