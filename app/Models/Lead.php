<?php

namespace App\Models;

use DateTimeInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lead extends Model
{
    public const STATUS_NEW = 'new';

    public const STATUS_CONTACTED = 'contacted';

    public const STATUS_QUALIFIED = 'qualified';

    public const STATUS_MEETING_SCHEDULED = 'meeting_scheduled';

    public const STATUS_PROPOSAL_SENT = 'proposal_sent';

    public const STATUS_WON = 'won';

    public const STATUS_LOST = 'lost';

    public const STATUSES = [
        self::STATUS_NEW, self::STATUS_CONTACTED, self::STATUS_QUALIFIED,
        self::STATUS_MEETING_SCHEDULED, self::STATUS_PROPOSAL_SENT,
        self::STATUS_WON, self::STATUS_LOST,
    ];

    public const PRIORITIES = ['low', 'medium', 'high'];

    public const SOURCES = ['website', 'google_ads', 'meta_ads', 'hubspot', 'referral', 'social_media', 'email_campaign', 'trade_show', 'other'];

    public const FUNNEL_GENERAL = 'general';

    public const FUNNEL_CORNERSTONE = 'cornerstone';

    public const FUNNELS = [
        self::FUNNEL_GENERAL,
        self::FUNNEL_CORNERSTONE,
    ];

    public const FUNNEL_LABELS = [
        self::FUNNEL_GENERAL => 'Sales pipeline',
        self::FUNNEL_CORNERSTONE => 'Cornerstone / spec homes',
    ];

    /** Who owes the next reply on a lead, shown in columns that track turns. */
    public const TURN_OURS = 'ours';

    public const TURN_THEIRS = 'theirs';

    public const TURN_GHOSTED = 'ghosted';

    public const TURNS = [self::TURN_OURS, self::TURN_THEIRS, self::TURN_GHOSTED];

    public const TURN_LABELS = [
        self::TURN_OURS => 'our turn',
        self::TURN_THEIRS => 'their turn',
        self::TURN_GHOSTED => 'ghosted',
    ];

    /** Activity types that count as contact with the lead. */
    public const CONTACT_ACTIVITY_TYPES = ['call', 'email', 'meeting', 'sms'];

    protected $attributes = [
        'turn' => self::TURN_OURS,
    ];

    protected $fillable = [
        'first_name',
        'last_name',
        'email',
        'phone',
        'build_location',
        'project_details',
        'source',
        'submitted_at',
        'external_source',
        'external_id',
        'funnel',
        'lead_stage_id',
        'status',
        'priority',
        'estimated_value_cents',
        'next_follow_up_date',
        'assigned_to_user_id',
        'turn',
        'last_contacted_at',
        'lost_reason',
        'won_at',
        'lost_at',
        'converted_project_id',
    ];

    protected static function booted(): void
    {
        static::creating(function (Lead $lead) {
            if ($lead->lead_stage_id !== null) {
                return;
            }

            $funnel = $lead->funnel ?? self::FUNNEL_GENERAL;
            $stage = LeadStage::matching($funnel, $lead->status ?? self::STATUS_NEW);

            if ($stage) {
                $lead->lead_stage_id = $stage->id;

                return;
            }

            $lead->moveToStage(LeadStage::matching($funnel, self::STATUS_NEW));
        });
    }

    public function moveToStage(LeadStage $stage): void
    {
        $this->lead_stage_id = $stage->id;
        $this->funnel = $stage->funnel;

        if ($this->status !== $stage->reporting_status) {
            $this->status = $stage->reporting_status;
            $this->won_at = $this->status === self::STATUS_WON ? now() : null;
            $this->lost_at = $this->status === self::STATUS_LOST ? now() : null;

            if ($this->status !== self::STATUS_LOST) {
                $this->lost_reason = null;
            }
        }
    }

    /** Keeps the newest contact time; an older backdated activity never moves it back. */
    public function recordContact(DateTimeInterface $at): void
    {
        if ($this->last_contacted_at === null || $this->last_contacted_at->lt($at)) {
            $this->last_contacted_at = $at;
        }
    }

    public function stage(): BelongsTo
    {
        return $this->belongsTo(LeadStage::class, 'lead_stage_id');
    }

    protected function casts(): array
    {
        return [
            'submitted_at' => 'datetime',
            'estimated_value_cents' => 'integer',
            'next_follow_up_date' => 'date:Y-m-d',
            'won_at' => 'datetime',
            'lost_at' => 'datetime',
            'last_contacted_at' => 'datetime',
        ];
    }

    /**
     * @return HasMany<LeadActivity, $this>
     */
    public function activities(): HasMany
    {
        return $this->hasMany(LeadActivity::class)->orderByDesc('created_at')->orderByDesc('id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignedTo(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to_user_id');
    }
}
