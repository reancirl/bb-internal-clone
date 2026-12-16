<?php

namespace Tests\Feature;

use App\Models\DailyLog;
use App\Models\DailyLogPhoto;
use App\Models\Project;
use App\Models\User;
use App\Support\DailyLogPhotoStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProjectPhotoGalleryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    private function makeLog(Project $project, User $user, string $date = '2026-08-10'): DailyLog
    {
        return DailyLog::create([
            'project_id' => $project->id,
            'user_id' => $user->id,
            'log_date' => $date,
            'notes' => 'Test log',
        ]);
    }

    private function attachPhoto(DailyLog $log): void
    {
        DailyLogPhotoStorage::attach($log, [UploadedFile::fake()->image('site.jpg', 800, 600)]);
    }

    private function projectPhoto(Project $project, User $uploader, string $stage, string $takenOn = '2026-08-10'): DailyLogPhoto
    {
        return DailyLogPhoto::create([
            'project_id' => $project->id,
            'stage' => $stage,
            'taken_on' => $takenOn,
            'uploaded_by_user_id' => $uploader->id,
            'path' => "project-photos/{$project->id}/".uniqid().'.jpg',
            'thumb_path' => "project-photos/{$project->id}/".uniqid().'-thumb.jpg',
            'original_name' => 'p.jpg',
            'size_bytes' => 100,
        ]);
    }

    public function test_gallery_lists_only_this_projects_photos_newest_first(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $other = Project::factory()->create();

        $this->attachPhoto($this->makeLog($project, $crew, '2026-07-02'));
        $this->attachPhoto($this->makeLog($project, $crew, '2026-08-10'));
        $this->attachPhoto($this->makeLog($other, $crew, '2026-08-10'));
        $this->projectPhoto($project, $crew, DailyLogPhoto::STAGE_BEFORE, '2026-06-01');

        $this->actingAs($crew)->get("/projects/{$project->id}/photos")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('projects/photos')
                ->has('photos', 3)
                ->where('photos.0.taken_on', '2026-08-10')
                ->where('photos.0.stage', 'during')
                ->where('photos.1.taken_on', '2026-07-02')
                ->where('photos.2.stage', 'before')
                ->where('photos.2.log_id', null)
                ->where('photos.0.uploader', $crew->name)
                ->where('canSetCover', false));
    }

    public function test_upload_goes_to_the_project_with_its_stage_and_creates_no_log(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();

        $this->actingAs($crew)->post("/projects/{$project->id}/photos", [
            'stage' => 'before',
            'photos' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.jpg')],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertSame(0, DailyLog::count());
        $photos = DailyLogPhoto::all();
        $this->assertCount(2, $photos);
        foreach ($photos as $photo) {
            $this->assertSame($project->id, $photo->project_id);
            $this->assertNull($photo->daily_log_id);
            $this->assertSame('before', $photo->stage);
            $this->assertSame($crew->id, $photo->uploaded_by_user_id);
            $this->assertSame(today()->toDateString(), $photo->taken_on->toDateString());
            Storage::disk(DailyLogPhoto::DISK)->assertExists([$photo->path, $photo->thumb_path]);
        }
    }

    public function test_upload_requires_a_valid_stage(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();

        $this->actingAs($crew)->post("/projects/{$project->id}/photos", [
            'stage' => 'someday',
            'photos' => [UploadedFile::fake()->image('a.jpg')],
        ])->assertSessionHasErrors('stage');

        $this->assertSame(0, DailyLogPhoto::count());
    }

    public function test_non_image_upload_is_rejected(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();

        $this->actingAs($crew)->post("/projects/{$project->id}/photos", [
            'stage' => 'during',
            'photos' => [UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf')],
        ])->assertSessionHasErrors('photos.0');

        $this->assertSame(0, DailyLogPhoto::count());
    }

    public function test_log_photos_join_the_project_as_during_photos(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $log = $this->makeLog($project, $crew, '2026-08-03');

        $this->attachPhoto($log);

        $photo = DailyLogPhoto::first();
        $this->assertSame($project->id, $photo->project_id);
        $this->assertSame('during', $photo->stage);
        $this->assertSame($crew->id, $photo->uploaded_by_user_id);
        $this->assertSame('2026-08-03', $photo->taken_on->toDateString());
    }

    public function test_moving_a_log_to_another_day_moves_its_photos(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $log = $this->makeLog(Project::factory()->create(), $crew, '2026-08-03');
        $this->attachPhoto($log);

        $this->actingAs($crew)->put("/daily-logs/{$log->id}", ['log_date' => '2026-08-01'])->assertRedirect();

        $this->assertSame('2026-08-01', DailyLogPhoto::first()->taken_on->toDateString());
    }

    public function test_uploader_can_retag_and_caption_their_photo(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $photo = $this->projectPhoto(Project::factory()->create(), $crew, DailyLogPhoto::STAGE_DURING);

        $this->actingAs($crew)->patch("/daily-log-photos/{$photo->id}", ['stage' => 'after', 'caption' => 'Finished kitchen'])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $photo->refresh();
        $this->assertSame('after', $photo->stage);
        $this->assertSame('Finished kitchen', $photo->caption);
    }

    public function test_retag_rejects_an_unknown_stage(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $photo = $this->projectPhoto(Project::factory()->create(), $crew, DailyLogPhoto::STAGE_DURING);

        $this->actingAs($crew)->patch("/daily-log-photos/{$photo->id}", ['stage' => 'later'])->assertSessionHasErrors('stage');

        $this->assertSame('during', $photo->refresh()->stage);
    }

    public function test_other_crew_cannot_retag_or_delete_but_admins_can(): void
    {
        $author = User::factory()->create(['role' => User::ROLE_CREW]);
        $other = User::factory()->create(['role' => User::ROLE_CREW]);
        $admin = User::factory()->admin()->create();
        $photo = $this->projectPhoto(Project::factory()->create(), $author, DailyLogPhoto::STAGE_DURING);

        $this->actingAs($other)->patch("/daily-log-photos/{$photo->id}", ['stage' => 'after'])->assertForbidden();
        $this->actingAs($other)->delete("/daily-log-photos/{$photo->id}")->assertForbidden();

        $this->actingAs($admin)->patch("/daily-log-photos/{$photo->id}", ['stage' => 'after'])->assertRedirect();
        $this->assertSame('after', $photo->refresh()->stage);
        $this->actingAs($admin)->delete("/daily-log-photos/{$photo->id}")->assertRedirect();
        $this->assertDatabaseMissing('daily_log_photos', ['id' => $photo->id]);
    }

    public function test_can_edit_flag_follows_ownership(): void
    {
        $author = User::factory()->create(['role' => User::ROLE_CREW]);
        $other = User::factory()->create(['role' => User::ROLE_CREW]);
        $admin = User::factory()->admin()->create();
        $project = Project::factory()->create();
        $this->attachPhoto($this->makeLog($project, $author));

        $this->actingAs($author)->get("/projects/{$project->id}/photos")
            ->assertInertia(fn ($page) => $page->where('photos.0.can_edit', true));
        $this->actingAs($other)->get("/projects/{$project->id}/photos")
            ->assertInertia(fn ($page) => $page->where('photos.0.can_edit', false));
        $this->actingAs($admin)->get("/projects/{$project->id}/photos")
            ->assertInertia(fn ($page) => $page->where('photos.0.can_edit', true)->where('canSetCover', true));
    }

    public function test_admin_sets_and_clears_the_cover_photo(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::factory()->create();
        $photo = $this->projectPhoto($project, $admin, DailyLogPhoto::STAGE_AFTER);

        $this->actingAs($admin)->patch("/projects/{$project->id}/cover", ['photo_id' => $photo->id])
            ->assertRedirect()
            ->assertSessionHasNoErrors();
        $this->assertSame($photo->id, $project->refresh()->cover_photo_id);

        $this->actingAs($admin)->patch("/projects/{$project->id}/cover", ['photo_id' => null])->assertRedirect();
        $this->assertNull($project->refresh()->cover_photo_id);
    }

    public function test_cover_must_be_a_photo_of_the_same_project(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::factory()->create();
        $foreign = $this->projectPhoto(Project::factory()->create(), $admin, DailyLogPhoto::STAGE_AFTER);

        $this->actingAs($admin)->patch("/projects/{$project->id}/cover", ['photo_id' => $foreign->id])
            ->assertSessionHasErrors('photo_id');
        $this->assertNull($project->refresh()->cover_photo_id);
    }

    public function test_crew_cannot_set_the_cover(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $project = Project::factory()->create();
        $photo = $this->projectPhoto($project, $crew, DailyLogPhoto::STAGE_AFTER);

        $this->actingAs($crew)->patch("/projects/{$project->id}/cover", ['photo_id' => $photo->id])->assertForbidden();
        $this->assertNull($project->refresh()->cover_photo_id);
    }

    public function test_deleting_the_cover_photo_clears_the_cover(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::factory()->create();
        $photo = $this->projectPhoto($project, $admin, DailyLogPhoto::STAGE_AFTER);
        $project->forceFill(['cover_photo_id' => $photo->id])->save();

        $this->actingAs($admin)->delete("/daily-log-photos/{$photo->id}")->assertRedirect();

        $this->assertNull($project->refresh()->cover_photo_id);
    }

    public function test_guests_cannot_view_the_gallery(): void
    {
        $project = Project::factory()->create();

        $this->get("/projects/{$project->id}/photos")->assertRedirect('/login');
    }
}
