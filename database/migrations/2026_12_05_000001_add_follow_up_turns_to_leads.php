<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('leads', function (Blueprint $table) {
            $table->string('turn')->default('ours');
            $table->timestamp('last_contacted_at')->nullable();
        });

        Schema::table('lead_stages', function (Blueprint $table) {
            $table->boolean('tracks_turns')->default(false);
        });

        DB::table('lead_stages')
            ->whereIn('legacy_key', ['qualified', 'proposal_sent'])
            ->update(['tracks_turns' => true]);

        // Last contact = the newest call, email, meeting, or text that is not still scheduled ahead.
        DB::table('leads')->update(['last_contacted_at' => DB::raw(
            "(select max(coalesce(completed_at, created_at)) from lead_activities
              where lead_activities.lead_id = leads.id
                and activity_type in ('call', 'email', 'meeting', 'sms')
                and (scheduled_at is null or completed_at is not null))"
        )]);
    }

    public function down(): void
    {
        Schema::table('lead_stages', fn (Blueprint $table) => $table->dropColumn('tracks_turns'));
        Schema::table('leads', fn (Blueprint $table) => $table->dropColumn(['turn', 'last_contacted_at']));
    }
};
