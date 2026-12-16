<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A comment on a dev task: text, images, or both. Only its author may delete it.
 */
class DevTaskComment extends Model
{
    protected $fillable = ['dev_task_id', 'user_id', 'body'];

    protected $visible = ['id', 'body', 'user_id', 'author', 'images', 'created_at'];

    protected static function booted(): void
    {
        // Delete images through Eloquent so DevTaskImage's hook removes their files.
        static::deleting(function (DevTaskComment $comment) {
            $comment->images()->get()->each->delete();
        });
    }

    public function isAuthoredBy(User $user): bool
    {
        return $this->user_id !== null && $this->user_id === $user->id;
    }

    /**
     * @return BelongsTo<DevTask, $this>
     */
    public function task(): BelongsTo
    {
        return $this->belongsTo(DevTask::class, 'dev_task_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<DevTaskImage, $this>
     */
    public function images(): HasMany
    {
        return $this->hasMany(DevTaskImage::class)->orderBy('id');
    }
}
