<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * An image on a dev task: attached to the task itself (no comment id) or to one of its comments.
 * Stored as uploaded, on the public disk, so a screenshot keeps its full resolution.
 */
class DevTaskImage extends Model
{
    public const DISK = 'public';

    protected $fillable = [
        'dev_task_id',
        'dev_task_comment_id',
        'uploaded_by_user_id',
        'path',
        'original_name',
        'size_bytes',
    ];

    protected $visible = ['id', 'url', 'original_name', 'size_bytes'];

    protected $appends = ['url'];

    protected static function booted(): void
    {
        // Databases cascade; files don't. Remove the file once the row is really gone, so a
        // rolled-back delete keeps it.
        static::deleted(function (DevTaskImage $image) {
            DB::afterCommit(fn () => Storage::disk(self::DISK)->delete($image->path));
        });
    }

    /**
     * Root-relative ("/storage/..."), so the image loads from whatever host serves the page. The
     * disk's absolute URL is built from APP_URL and breaks when the app is opened at another
     * address (e.g. APP_URL=http://localhost while `artisan serve` runs on 127.0.0.1:8000).
     */
    public function getUrlAttribute(): string
    {
        $path = parse_url(Storage::disk(self::DISK)->url($this->path), PHP_URL_PATH);

        return '/'.ltrim((string) $path, '/');
    }

    /**
     * @return BelongsTo<DevTask, $this>
     */
    public function task(): BelongsTo
    {
        return $this->belongsTo(DevTask::class, 'dev_task_id');
    }

    /**
     * @return BelongsTo<DevTaskComment, $this>
     */
    public function comment(): BelongsTo
    {
        return $this->belongsTo(DevTaskComment::class, 'dev_task_comment_id');
    }
}
