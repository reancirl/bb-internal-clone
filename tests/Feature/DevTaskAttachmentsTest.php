<?php

namespace Tests\Feature;

use App\Models\DevBoardColumn;
use App\Models\DevTask;
use App\Models\DevTaskComment;
use App\Models\DevTaskImage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * FEAT-019: images on dev tasks, comments with images, and the counts the board shows.
 */
class DevTaskAttachmentsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake(DevTaskImage::DISK);
        $this->admin = User::factory()->admin()->create();
    }

    private function makeTask(string $title = 'Task'): DevTask
    {
        $task = new DevTask(['title' => $title]);
        $task->moveTo(DevBoardColumn::ordered()->firstOrFail());
        $task->save();

        return $task;
    }

    private function png(string $name = 'shot.png'): UploadedFile
    {
        return UploadedFile::fake()->image($name, 40, 30);
    }

    /** Post a comment through the endpoint and return it. */
    private function comment(DevTask $task, array $payload, ?User $as = null): DevTaskComment
    {
        $this->actingAs($as ?? $this->admin)
            ->post("/admin/dev-tasks/{$task->id}/comments", $payload)
            ->assertSessionHasNoErrors();

        return DevTaskComment::latest('id')->firstOrFail();
    }

    // ---- Task images --------------------------------------------------------------------

    public function test_admin_can_upload_several_images_to_a_task(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png('one.png'), UploadedFile::fake()->image('two.jpg')]])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', '2 images added.');

        $images = $task->images()->get();
        $this->assertCount(2, $images);
        $this->assertSame(['one.png', 'two.jpg'], $images->pluck('original_name')->all());
        foreach ($images as $image) {
            $this->assertNull($image->dev_task_comment_id);
            $this->assertSame($this->admin->id, $image->uploaded_by_user_id);
            $this->assertStringStartsWith("dev-task-images/{$task->id}/", $image->path);
            Storage::disk(DevTaskImage::DISK)->assertExists($image->path);
        }

        $this->get('/admin/dev-board')->assertInertia(fn ($page) => $page
            ->has('tasks.0.images', 2)
            ->where('tasks.0.images.0.original_name', 'one.png')
            // Root-relative, so it does not depend on APP_URL matching the address in the browser.
            ->where('tasks.0.images.0.url', '/storage/'.$images[0]->path)
            ->missing('tasks.0.images.0.path'));
    }

    public function test_one_image_says_image_in_the_toast(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png()]])
            ->assertSessionHas('success', '1 image added.');
    }

    public function test_gif_and_webp_are_accepted(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/images", ['images' => [
                UploadedFile::fake()->image('anim.gif'),
                UploadedFile::fake()->create('photo.webp', 20, 'image/webp'),
            ]])
            ->assertSessionHasNoErrors();

        $this->assertSame(2, $task->images()->count());
    }

    public function test_a_new_task_is_saved_with_its_images(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/dev-tasks', ['title' => 'Broken header', 'images' => [$this->png('a.png'), $this->png('b.png')]])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Task added.');

        $task = DevTask::firstOrFail();
        $this->assertSame(['a.png', 'b.png'], $task->images()->pluck('original_name')->all());
        foreach ($task->images as $image) {
            Storage::disk(DevTaskImage::DISK)->assertExists($image->path);
        }
    }

    public function test_a_new_task_with_a_bad_image_is_not_created(): void
    {
        $this->actingAs($this->admin)
            ->post('/admin/dev-tasks', ['title' => 'Nope', 'images' => [UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')]])
            ->assertSessionHasErrors(['images.0' => '"notes.pdf" is not a JPG, PNG, GIF or WebP image.']);

        $this->assertSame(0, DevTask::count());
        $this->assertSame(0, DevTaskImage::count());
        $this->assertSame([], Storage::disk(DevTaskImage::DISK)->allFiles());
    }

    /**
     * @return array<string, array{0: callable(): array<int, UploadedFile>, 1: string, 2: string}>
     */
    public static function invalidBatches(): array
    {
        return [
            'not an image' => [fn () => [UploadedFile::fake()->create('notes.pdf', 10, 'application/pdf')], 'images.0', '"notes.pdf" is not a JPG, PNG, GIF or WebP image.'],
            'svg' => [fn () => [UploadedFile::fake()->create('logo.svg', 2, 'image/svg+xml')], 'images.0', '"logo.svg" is not a JPG, PNG, GIF or WebP image.'],
            'bmp' => [fn () => [UploadedFile::fake()->create('old.bmp', 20, 'image/bmp')], 'images.0', '"old.bmp" is not a JPG, PNG, GIF or WebP image.'],
            'over 10 MB' => [fn () => [UploadedFile::fake()->create('huge.png', 10 * 1024 + 1, 'image/png')], 'images.0', '"huge.png" is larger than 10 MB.'],
            'more than 10' => [fn () => array_map(fn ($i) => UploadedFile::fake()->image("s{$i}.png", 10, 10), range(1, 11)), 'images', 'Attach at most 10 images at a time.'],
            'batch over 25 MB' => [
                fn () => array_map(fn ($i) => UploadedFile::fake()->create("p{$i}.png", 9 * 1024, 'image/png'), range(1, 3)),
                'images',
                'These images add up to more than 25 MB. Upload them in smaller batches.',
            ],
        ];
    }

    #[DataProvider('invalidBatches')]
    public function test_image_limits_apply_to_tasks_new_tasks_and_comments(callable $files, string $field, string $message): void
    {
        $task = $this->makeTask();
        $this->actingAs($this->admin);

        $this->post("/admin/dev-tasks/{$task->id}/images", ['images' => $files()])->assertSessionHasErrors([$field => $message]);
        $this->post('/admin/dev-tasks', ['title' => 'With images', 'images' => $files()])->assertSessionHasErrors([$field => $message]);
        $this->post("/admin/dev-tasks/{$task->id}/comments", ['body' => 'See attached', 'images' => $files()])->assertSessionHasErrors([$field => $message]);

        $this->assertSame(1, DevTask::count());
        $this->assertSame(0, DevTaskComment::count());
        $this->assertSame(0, DevTaskImage::count());
        $this->assertSame([], Storage::disk(DevTaskImage::DISK)->allFiles());
    }

    public function test_exactly_ten_images_within_25_mb_are_accepted(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/images", ['images' => array_map(fn ($i) => $this->png("s{$i}.png"), range(1, 10))])
            ->assertSessionHasNoErrors();

        $this->assertSame(10, $task->images()->count());
    }

    public function test_uploading_needs_at_least_one_image(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/images", [])
            ->assertSessionHasErrors(['images' => 'Choose at least one image.']);
    }

    public function test_removing_an_image_deletes_its_file(): void
    {
        $task = $this->makeTask();
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png('keep.png'), $this->png('drop.png')]]);
        [$keep, $drop] = $task->images()->get()->all();

        $this->delete("/admin/dev-tasks/{$task->id}/images/{$drop->id}")
            ->assertSessionHas('success', 'Image removed.');

        $this->assertModelMissing($drop);
        Storage::disk(DevTaskImage::DISK)->assertMissing($drop->path);
        Storage::disk(DevTaskImage::DISK)->assertExists($keep->path);
    }

    public function test_an_image_from_another_task_is_a_404(): void
    {
        $task = $this->makeTask('A');
        $other = $this->makeTask('B');
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$other->id}/images", ['images' => [$this->png()]]);
        $image = $other->images()->firstOrFail();

        $this->delete("/admin/dev-tasks/{$task->id}/images/{$image->id}")->assertNotFound();

        $this->assertModelExists($image);
        Storage::disk(DevTaskImage::DISK)->assertExists($image->path);
    }

    public function test_a_comments_image_cannot_be_removed_as_a_task_image(): void
    {
        $task = $this->makeTask();
        $comment = $this->comment($task, ['images' => [$this->png()]]);
        $image = $comment->images()->firstOrFail();

        $this->delete("/admin/dev-tasks/{$task->id}/images/{$image->id}")->assertNotFound();

        $this->assertModelExists($image);
    }

    public function test_deleting_a_task_deletes_its_comments_images_and_files(): void
    {
        $task = $this->makeTask();
        $other = $this->makeTask('Other');
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png(), $this->png()]]);
        $this->comment($task, ['body' => 'With a picture', 'images' => [$this->png()]]);
        $this->comment($task, ['body' => 'Text only']);
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$other->id}/images", ['images' => [$this->png('other.png')]]);
        $otherImage = $other->images()->firstOrFail();
        $paths = DevTaskImage::where('dev_task_id', $task->id)->pluck('path');
        $this->assertCount(3, $paths);
        $this->assertTrue(Storage::disk(DevTaskImage::DISK)->directoryExists("dev-task-images/{$task->id}"));

        $this->delete("/admin/dev-tasks/{$task->id}")->assertSessionHas('success', 'Task deleted.');

        $this->assertModelMissing($task);
        $this->assertSame(0, DevTaskComment::where('dev_task_id', $task->id)->count());
        $this->assertSame(0, DevTaskImage::where('dev_task_id', $task->id)->count());
        foreach ($paths as $path) {
            Storage::disk(DevTaskImage::DISK)->assertMissing($path);
        }
        $this->assertFalse(Storage::disk(DevTaskImage::DISK)->directoryExists("dev-task-images/{$task->id}"));
        Storage::disk(DevTaskImage::DISK)->assertExists($otherImage->path);
    }

    // ---- Comments -----------------------------------------------------------------------

    public function test_admin_can_comment_with_text(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/comments", ['body' => "  Repro'd on staging.  "])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Comment added.');

        $comment = $task->comments()->firstOrFail();
        $this->assertSame("Repro'd on staging.", $comment->body);
        $this->assertSame($this->admin->id, $comment->user_id);
        $this->assertSame(0, $comment->images()->count());
    }

    public function test_a_comment_can_be_images_only_or_text_and_images(): void
    {
        $task = $this->makeTask();

        $imagesOnly = $this->comment($task, ['images' => [$this->png('a.png'), $this->png('b.png')]]);
        $this->assertNull($imagesOnly->body);
        $this->assertSame(['a.png', 'b.png'], $imagesOnly->images()->pluck('original_name')->all());

        $both = $this->comment($task, ['body' => 'Here', 'images' => [$this->png('c.png')]]);
        $this->assertSame('Here', $both->body);
        $this->assertSame(1, $both->images()->count());

        // Comment images stay off the task's own images.
        $this->assertSame(0, $task->images()->count());
        $this->assertSame(3, DevTaskImage::where('dev_task_id', $task->id)->whereNotNull('dev_task_comment_id')->count());
    }

    public function test_board_lists_comments_newest_first_with_author_and_images(): void
    {
        $task = $this->makeTask();
        $writer = User::factory()->admin()->create(['name' => 'Kev Writer']);
        $this->comment($task, ['body' => 'First'], $this->admin);
        $this->comment($task, ['body' => 'Second', 'images' => [$this->png('proof.png')]], $writer);
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png('task.png')]]);

        $this->get('/admin/dev-board')->assertInertia(fn ($page) => $page
            ->has('tasks.0.images', 1)
            ->where('tasks.0.images.0.original_name', 'task.png')
            ->has('tasks.0.comments', 2)
            ->where('tasks.0.comments.0.body', 'Second')
            ->where('tasks.0.comments.0.author.name', 'Kev Writer')
            ->where('tasks.0.comments.0.user_id', $writer->id)
            ->where('tasks.0.comments.0.images.0.original_name', 'proof.png')
            ->has('tasks.0.comments.0.created_at')
            ->where('tasks.0.comments.1.body', 'First')
            ->has('tasks.0.comments.1.images', 0));
    }

    public function test_an_empty_or_blank_comment_is_refused(): void
    {
        $task = $this->makeTask();
        $this->actingAs($this->admin);

        foreach ([[], ['body' => ''], ['body' => "   \n\t "], ['body' => '   ', 'images' => []]] as $payload) {
            $this->post("/admin/dev-tasks/{$task->id}/comments", $payload)
                ->assertSessionHasErrors(['body' => 'Write a comment or attach an image.']);
        }

        $this->assertSame(0, DevTaskComment::count());
    }

    public function test_a_comment_body_has_a_length_limit(): void
    {
        $task = $this->makeTask();

        $this->actingAs($this->admin)
            ->post("/admin/dev-tasks/{$task->id}/comments", ['body' => str_repeat('a', 10001)])
            ->assertSessionHasErrors('body');
    }

    public function test_only_the_author_can_delete_a_comment(): void
    {
        $task = $this->makeTask();
        $comment = $this->comment($task, ['body' => 'Mine', 'images' => [$this->png()]]);
        $image = $comment->images()->firstOrFail();
        $otherAdmin = User::factory()->admin()->create();

        $this->actingAs($otherAdmin)->delete("/admin/dev-tasks/{$task->id}/comments/{$comment->id}")->assertForbidden();
        $this->assertModelExists($comment);
        Storage::disk(DevTaskImage::DISK)->assertExists($image->path);

        $this->actingAs($this->admin)
            ->delete("/admin/dev-tasks/{$task->id}/comments/{$comment->id}")
            ->assertSessionHas('success', 'Comment deleted.');

        $this->assertModelMissing($comment);
        $this->assertModelMissing($image);
        Storage::disk(DevTaskImage::DISK)->assertMissing($image->path);
    }

    public function test_a_comment_whose_author_was_removed_cannot_be_deleted(): void
    {
        $task = $this->makeTask();
        $comment = DevTaskComment::create(['dev_task_id' => $task->id, 'user_id' => null, 'body' => 'Orphan']);

        $this->actingAs($this->admin)->delete("/admin/dev-tasks/{$task->id}/comments/{$comment->id}")->assertForbidden();
        $this->assertModelExists($comment);
    }

    public function test_a_comment_from_another_task_is_a_404(): void
    {
        $task = $this->makeTask('A');
        $other = $this->makeTask('B');
        $comment = $this->comment($other, ['body' => 'On B']);

        $this->actingAs($this->admin)->delete("/admin/dev-tasks/{$task->id}/comments/{$comment->id}")->assertNotFound();
        $this->assertModelExists($comment);
    }

    // ---- Access -------------------------------------------------------------------------

    public function test_crew_cannot_add_or_remove_images_or_comments(): void
    {
        $task = $this->makeTask();
        $this->actingAs($this->admin)->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png()]]);
        $image = $task->images()->firstOrFail();
        $comment = $this->comment($task, ['body' => 'Admin note']);
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);

        $this->actingAs($crew)->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png()]])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/dev-tasks/{$task->id}/images/{$image->id}")->assertForbidden();
        $this->actingAs($crew)->post("/admin/dev-tasks/{$task->id}/comments", ['body' => 'Hi'])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/dev-tasks/{$task->id}/comments/{$comment->id}")->assertForbidden();
        $this->actingAs($crew)->post('/admin/dev-tasks', ['title' => 'Nope', 'images' => [$this->png()]])->assertForbidden();

        $this->assertSame(1, DevTaskImage::count());
        $this->assertSame(1, DevTaskComment::count());
        $this->assertSame(1, DevTask::count());
    }

    public function test_guests_are_sent_to_login(): void
    {
        $task = $this->makeTask();

        $this->post("/admin/dev-tasks/{$task->id}/images", ['images' => [$this->png()]])->assertRedirect('/login');
        $this->post("/admin/dev-tasks/{$task->id}/comments", ['body' => 'Hi'])->assertRedirect('/login');
        $this->assertSame(0, DevTaskImage::count());
        $this->assertSame(0, DevTaskComment::count());
    }
}
