<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * FEAT-018: photos belong to the project, not only to a daily log.
 *
 * The daily_log_photos table is extended in place (no copy): every photo gets
 * its project, a stage (before / during / after), its uploader and the day it
 * was taken. The log link becomes optional, so the Photos tab can take uploads
 * without inventing a log. Projects get an optional cover photo.
 *
 * The placeholder logs the old gallery upload created ("Photos added from the
 * project gallery.", nothing else filled in) are removed; their photos stay
 * on the project.
 */
return new class extends Migration
{
    private const GALLERY_NOTE = 'Photos added from the project gallery.';

    public function up(): void
    {
        Schema::table('daily_log_photos', function (Blueprint $table) {
            $table->foreignId('project_id')->nullable()->after('id')->constrained()->cascadeOnDelete();
            $table->string('stage', 10)->default('during')->after('daily_log_id');
            $table->date('taken_on')->nullable()->after('stage');
            $table->foreignId('uploaded_by_user_id')->nullable()->after('taken_on')->constrained('users')->nullOnDelete();
            $table->string('caption', 255)->nullable()->after('original_name');
        });

        $this->backfillFromLogs();

        Schema::table('daily_log_photos', function (Blueprint $table) {
            $table->foreignId('daily_log_id')->nullable()->change();
            $table->foreignId('project_id')->nullable(false)->change();
            $table->date('taken_on')->nullable(false)->change();
            $table->index(['project_id', 'stage']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->foreignId('cover_photo_id')->nullable()->constrained('daily_log_photos')->nullOnDelete();
        });

        $this->removeGalleryPlaceholders();
    }

    /**
     * Every existing photo came through a log: copy its project, author and
     * date. Public so the data step can be tested without the schema change.
     */
    public function backfillFromLogs(): void
    {
        DB::statement('UPDATE daily_log_photos SET
            project_id = (SELECT daily_logs.project_id FROM daily_logs WHERE daily_logs.id = daily_log_photos.daily_log_id),
            uploaded_by_user_id = (SELECT daily_logs.user_id FROM daily_logs WHERE daily_logs.id = daily_log_photos.daily_log_id),
            taken_on = (SELECT daily_logs.log_date FROM daily_logs WHERE daily_logs.id = daily_log_photos.daily_log_id)
            WHERE daily_log_id IS NOT NULL');
    }

    /**
     * Delete the logs the old gallery upload invented, keeping their photos
     * on the project. A log with anything filled in besides the stock note
     * is a real log and stays.
     */
    public function removeGalleryPlaceholders(): void
    {
        DB::transaction(function () {
            $placeholderIds = DB::table('daily_logs')
                ->where('notes', self::GALLERY_NOTE)
                ->whereNull('weather')
                ->whereNull('temperature_f')
                ->whereNull('crew_present')
                ->whereNull('issues')
                ->pluck('id');

            foreach ($placeholderIds->chunk(500) as $ids) {
                DB::table('daily_log_photos')->whereIn('daily_log_id', $ids)->update(['daily_log_id' => null]);
                DB::table('daily_logs')->whereIn('id', $ids)->delete();
            }
        });
    }

    public function down(): void
    {
        // Photos without a log get one again, the way the old gallery made them:
        // one placeholder log per project, uploader and day.
        DB::transaction(function () {
            $groups = DB::table('daily_log_photos')
                ->whereNull('daily_log_id')
                ->select('project_id', 'uploaded_by_user_id', 'taken_on')
                ->distinct()
                ->get();

            foreach ($groups as $group) {
                $logId = DB::table('daily_logs')->insertGetId([
                    'project_id' => $group->project_id,
                    'user_id' => $group->uploaded_by_user_id,
                    'log_date' => $group->taken_on,
                    'notes' => self::GALLERY_NOTE,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                DB::table('daily_log_photos')
                    ->whereNull('daily_log_id')
                    ->where('project_id', $group->project_id)
                    ->where('taken_on', $group->taken_on)
                    ->when(
                        $group->uploaded_by_user_id === null,
                        fn ($q) => $q->whereNull('uploaded_by_user_id'),
                        fn ($q) => $q->where('uploaded_by_user_id', $group->uploaded_by_user_id),
                    )
                    ->update(['daily_log_id' => $logId]);
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->dropConstrainedForeignId('cover_photo_id');
        });

        Schema::table('daily_log_photos', function (Blueprint $table) {
            $table->dropIndex(['project_id', 'stage']);
            $table->dropConstrainedForeignId('project_id');
            $table->dropConstrainedForeignId('uploaded_by_user_id');
            $table->dropColumn(['stage', 'taken_on', 'caption']);
            $table->foreignId('daily_log_id')->nullable(false)->change();
        });
    }
};
