<?php

namespace Tests\Feature;

use App\Models\DailyLog;
use App\Models\DailyLogPhoto;
use App\Models\Project;
use App\Models\ProjectTask;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * FEAT-018: the tabbed project page (Overview, Daily Logs, Estimate) and the
 * projects list with cover photos.
 */
class ProjectOverviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    private function photo(Project $project, string $stage, string $takenOn, ?User $uploader = null): DailyLogPhoto
    {
        return DailyLogPhoto::create([
            'project_id' => $project->id,
            'stage' => $stage,
            'taken_on' => $takenOn,
            'uploaded_by_user_id' => $uploader?->id,
            'path' => 'project-photos/'.uniqid().'.jpg',
            'thumb_path' => 'project-photos/'.uniqid().'-thumb.jpg',
            'original_name' => 'p.jpg',
            'size_bytes' => 100,
        ]);
    }

    private function log(Project $project, User $author, string $date, string $notes = 'Framing'): DailyLog
    {
        return DailyLog::create(['project_id' => $project->id, 'user_id' => $author->id, 'log_date' => $date, 'notes' => $notes]);
    }

    public function test_overview_pairs_the_first_before_with_the_newest_after(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $firstBefore = $this->photo($project, 'before', '2026-05-01');
        $this->photo($project, 'before', '2026-05-03');
        $this->photo($project, 'during', '2026-06-01');
        $this->photo($project, 'after', '2026-07-01');
        $newestAfter = $this->photo($project, 'after', '2026-07-09');

        $this->actingAs($crew)->get("/projects/{$project->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('projects/show')
                ->where('before.id', $firstBefore->id)
                ->where('after.id', $newestAfter->id)
                ->where('cover.id', $newestAfter->id)
                ->where('photoCounts', ['before' => 2, 'during' => 1, 'after' => 2]));
    }

    public function test_a_chosen_after_cover_is_the_after_photo_and_the_cover(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $chosen = $this->photo($project, 'after', '2026-07-01');
        $this->photo($project, 'after', '2026-07-09');
        $project->forceFill(['cover_photo_id' => $chosen->id])->save();

        $this->actingAs($crew)->get("/projects/{$project->id}")
            ->assertInertia(fn ($page) => $page
                ->where('after.id', $chosen->id)
                ->where('cover.id', $chosen->id));
    }

    public function test_overview_without_photos_or_logs_has_empty_slots(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();

        $this->actingAs($crew)->get("/projects/{$project->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('before', null)
                ->where('after', null)
                ->where('cover', null)
                ->where('latestLog', null)
                ->where('logCount', 0)
                ->where('openTaskCount', 0));
    }

    public function test_overview_shows_the_latest_log_and_open_tasks(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $this->log($project, $crew, '2026-08-01', 'Old');
        $this->log($project, $crew, '2026-08-09', 'Newest');
        $this->log(Project::factory()->create(), $crew, '2026-08-20', 'Other project');

        foreach (['open', 'in_progress', 'done'] as $i => $status) {
            ProjectTask::create([
                'project_id' => $project->id,
                'number' => $i + 1,
                'title' => "Task {$status}",
                'priority' => 'medium',
                'status' => $status,
                'created_by_user_id' => $crew->id,
            ]);
        }

        $this->actingAs($crew)->get("/projects/{$project->id}")
            ->assertInertia(fn ($page) => $page
                ->where('latestLog.notes', 'Newest')
                ->where('logCount', 2)
                ->where('openTaskCount', 2)
                ->has('openTasks', 2));
    }

    public function test_daily_logs_tab_lists_only_this_projects_logs(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $other = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $this->log($project, $crew, '2026-08-01');
        $this->log($project, $other, '2026-08-05');
        $this->log(Project::factory()->create(), $crew, '2026-08-09');

        $this->actingAs($crew)->get("/projects/{$project->id}/daily-logs")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('projects/daily-logs')
                ->has('logs.data', 2)
                ->where('logs.data.0.log_date', '2026-08-05')
                ->where('logs.data.0.editable', false)
                ->where('logs.data.1.editable', true));
    }

    public function test_new_project_lands_on_the_estimate_tab(): void
    {
        $admin = User::factory()->admin()->create();

        $response = $this->actingAs($admin)->post('/projects', ['name' => 'Fresh Build', 'status' => 'lead']);

        $response->assertRedirect(route('projects.estimate', Project::where('name', 'Fresh Build')->first()));
    }

    public function test_projects_list_carries_cover_thumb_and_latest_log_date(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $withCover = Project::factory()->create();
        $afterOnly = Project::factory()->create();
        $bare = Project::factory()->create();

        $cover = $this->photo($withCover, 'during', '2026-06-01');
        $this->photo($withCover, 'after', '2026-07-01');
        $withCover->forceFill(['cover_photo_id' => $cover->id])->save();

        $this->photo($afterOnly, 'during', '2026-08-01');
        $after = $this->photo($afterOnly, 'after', '2026-07-01');
        $this->log($afterOnly, $crew, '2026-08-02');
        $this->log($afterOnly, $crew, '2026-08-12');

        $this->actingAs($crew)->get('/projects')
            ->assertOk()
            ->assertInertia(function ($page) use ($withCover, $afterOnly, $bare, $cover, $after) {
                $rows = collect($page->toArray()['props']['projects']['data'])->keyBy('id');

                $this->assertSame(route('daily-logs.photos.thumb', $cover->id), $rows[$withCover->id]['cover_thumb_url']);
                $this->assertSame(route('daily-logs.photos.thumb', $after->id), $rows[$afterOnly->id]['cover_thumb_url']);
                $this->assertNull($rows[$bare->id]['cover_thumb_url']);
                $this->assertSame('2026-08-12', $rows[$afterOnly->id]['latest_log_date']);
                $this->assertNull($rows[$bare->id]['latest_log_date']);
                $this->assertSame(2, $rows[$afterOnly->id]['photos_count']);
            });
    }

    /**
     * The migration's data steps, run on the migrated schema. (On SQLite the
     * schema half rebuilds `projects`, which cascades inside the test
     * transaction; Postgres alters in place. The schema half was checked
     * there with a migrate, rollback and migrate on local data.)
     */
    public function test_migration_backfills_photos_and_removes_placeholder_logs(): void
    {
        $migration = require database_path('migrations/2026_12_10_000001_add_project_stage_to_daily_log_photos.php');
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();

        $placeholder = $this->log($project, $crew, '2026-08-04', 'Photos added from the project gallery.');
        $real = $this->log($project, $crew, '2026-08-05', 'Photos added from the project gallery.');
        $real->update(['issues' => 'Rain']);

        foreach ([$placeholder, $real] as $log) {
            // Rows as they stood before the migration: no uploader, no real date.
            DB::table('daily_log_photos')->insert([
                'project_id' => $project->id, 'daily_log_id' => $log->id, 'taken_on' => '2000-01-01',
                'path' => "p{$log->id}.jpg", 'thumb_path' => "p{$log->id}-t.jpg",
                'original_name' => 'p.jpg', 'size_bytes' => 1, 'sort_order' => 0, 'created_at' => now(), 'updated_at' => now(),
            ]);
        }

        $migration->backfillFromLogs();
        $migration->removeGalleryPlaceholders();

        // The placeholder log is gone; its photo stays on the project, dated and credited.
        $this->assertDatabaseMissing('daily_logs', ['id' => $placeholder->id]);
        $moved = DailyLogPhoto::where('path', "p{$placeholder->id}.jpg")->first();
        $this->assertNull($moved->daily_log_id);
        $this->assertSame($project->id, $moved->project_id);
        $this->assertSame($crew->id, $moved->uploaded_by_user_id);
        $this->assertSame('2026-08-04', $moved->taken_on->toDateString());
        $this->assertSame('during', $moved->stage);

        // A log that carries anything else is a real log and is kept.
        $this->assertDatabaseHas('daily_logs', ['id' => $real->id]);
        $this->assertSame($real->id, DailyLogPhoto::where('path', "p{$real->id}.jpg")->value('daily_log_id'));
    }
}
