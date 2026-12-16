<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/**
 * A project photo. The class keeps its historical name: photos started out
 * as daily-log attachments, and since FEAT-018 the log link is optional.
 * Every photo belongs to a project and carries a stage (before / during /
 * after); see DECISIONS.md D-012.
 */
class DailyLogPhoto extends Model
{
    public const DISK = 'local';

    public const STAGE_BEFORE = 'before';

    public const STAGE_DURING = 'during';

    public const STAGE_AFTER = 'after';

    public const STAGES = [self::STAGE_BEFORE, self::STAGE_DURING, self::STAGE_AFTER];

    protected $fillable = [
        'project_id',
        'daily_log_id',
        'stage',
        'taken_on',
        'uploaded_by_user_id',
        'path',
        'thumb_path',
        'original_name',
        'caption',
        'size_bytes',
        'sort_order',
    ];

    protected $attributes = [
        'stage' => self::STAGE_DURING,
    ];

    protected function casts(): array
    {
        return [
            'taken_on' => 'date:Y-m-d',
        ];
    }

    protected static function booted(): void
    {
        // A photo created through a log inherits the log's project, author
        // and date unless they were given.
        static::creating(function (DailyLogPhoto $photo) {
            $log = $photo->daily_log_id ? DailyLog::find($photo->daily_log_id) : null;

            $photo->project_id ??= $log?->project_id;
            $photo->uploaded_by_user_id ??= $log?->user_id;
            $photo->taken_on ??= $log?->log_date ?? today();
        });

        // Databases cascade; files don't. Remove both renditions from disk
        // whenever the row goes away (direct delete or log delete).
        static::deleted(function (DailyLogPhoto $photo) {
            Storage::disk(self::DISK)->delete([$photo->path, $photo->thumb_path]);
        });
    }

    /**
     * @return BelongsTo<DailyLog, $this>
     */
    public function log(): BelongsTo
    {
        return $this->belongsTo(DailyLog::class, 'daily_log_id');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_user_id');
    }

    /**
     * Admins edit every photo; crew edit the photos they uploaded and the
     * photos on their own logs.
     */
    public function editableBy(User $user): bool
    {
        if ($user->isAdmin() || $this->uploaded_by_user_id === $user->id) {
            return true;
        }

        return $this->log !== null && $this->log->editableBy($user);
    }

    /**
     * The shape the project pages use for a photo.
     *
     * @return array<string, mixed>
     */
    public function toCard(User $viewer): array
    {
        return [
            'id' => $this->id,
            'thumb_url' => route('daily-logs.photos.thumb', $this),
            'full_url' => route('daily-logs.photos.show', $this),
            'stage' => $this->stage,
            'caption' => $this->caption,
            'taken_on' => $this->taken_on->toDateString(),
            'uploader' => $this->uploader?->name,
            'log_id' => $this->daily_log_id,
            'original_name' => $this->original_name,
            'can_edit' => $this->editableBy($viewer),
        ];
    }
}
