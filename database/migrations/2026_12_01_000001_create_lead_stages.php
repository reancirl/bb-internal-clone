<?php

use App\Models\Lead;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lead_stages', function (Blueprint $table) {
            $table->id();
            $table->string('funnel');
            $table->string('label');
            $table->string('reporting_status');
            $table->string('legacy_key')->nullable();
            $table->unsignedInteger('position');
            $table->boolean('is_intake')->default(false);
            $table->timestamp('archived_at')->nullable();
            $table->index(['funnel', 'archived_at', 'position']);
        });

        Schema::table('leads', function (Blueprint $table) {
            $table->foreignId('lead_stage_id')->nullable()->constrained('lead_stages')->restrictOnDelete();
            $table->index('lead_stage_id');
        });

        foreach (Lead::FUNNELS as $funnel) {
            foreach (Lead::STATUSES as $position => $status) {
                $id = DB::table('lead_stages')->insertGetId([
                    'funnel' => $funnel,
                    'label' => ucwords(str_replace('_', ' ', $status)),
                    'reporting_status' => $status,
                    'legacy_key' => $status,
                    'position' => $position,
                    'is_intake' => $status === Lead::STATUS_NEW,
                ]);
                DB::table('leads')->where('funnel', $funnel)->where('status', $status)->update(['lead_stage_id' => $id]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('leads', function (Blueprint $table) {
            $table->dropIndex(['lead_stage_id']);
            $table->dropConstrainedForeignId('lead_stage_id');
        });
        Schema::dropIfExists('lead_stages');
    }
};
