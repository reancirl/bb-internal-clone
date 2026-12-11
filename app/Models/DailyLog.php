<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DailyLog extends Model
{
    public const WEATHER_OPTIONS = ['Sunny', 'Partly cloudy', 'Overcast', 'Rain', 'Snow', 'Windy', 'Freezing'];

    /** Relations toCard() reads; eager-load them for lists. */
    public const CARD_RELATIONS = ['project:id,name', 'author:id,name', 'photos:id,daily_log_id,stage'];

    protected $fillable = [
        'project_id',
        'user_id',
        'log_date',
        'notes',
        'weather',
        'temperature_f',
        'crew_present',
        'issues',
    ];

    protected function casts(): array
    {
        return [
            'log_date' => 'date:Y-m-d',
            'temperature_f' => 'integer',
        ];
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
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * @return HasMany<DailyLogPhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(DailyLogPhoto::class)->orderBy('sort_order')->orderBy('id');
    }

    protected static function booted(): void
    {
        // Cascade file cleanup: DB-level FK cascade would bypass the photo
        // model's deleted hook, so delete photos through Eloquent first.
        static::deleting(function (DailyLog $log) {
            $log->photos()->get()->each->delete();
        });

        // A log's photos are dated by the log; keep them in step when the
        // log is moved to another day.
        static::updated(function (DailyLog $log) {
            if ($log->wasChanged('log_date')) {
                $log->photos()->update(['taken_on' => $log->log_date]);
            }
        });
    }

    public function editableBy(User $user): bool
    {
        return $user->isAdmin() || $this->user_id === $user->id;
    }

    /**
     * The shape the log lists use. Load CARD_RELATIONS first.
     *
     * @return array<string, mixed>
     */
    public function toCard(User $viewer): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'project_name' => $this->project->name ?? '—',
            'log_date' => $this->log_date->toDateString(),
            'notes' => $this->notes,
            'weather' => $this->weather,
            'temperature_f' => $this->temperature_f,
            'crew_present' => $this->crew_present,
            'issues' => $this->issues,
            'author' => $this->author->name ?? 'Unknown',
            'created_at' => $this->created_at->toISOString(),
            'editable' => $this->editableBy($viewer),
            'photos' => $this->photos->map(fn (DailyLogPhoto $p) => ['id' => $p->id, 'stage' => $p->stage])->values(),
        ];
    }
}
