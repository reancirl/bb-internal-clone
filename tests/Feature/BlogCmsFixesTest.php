<?php

namespace Tests\Feature;

use App\Http\Controllers\BlogPostController;
use App\Models\BlogCategory;
use App\Models\BlogMedia;
use App\Models\User;
use App\Support\BlogMediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * Bugs found reviewing the blog CMS: large photos, upload limits, the picker's reach, category
 * names, and the list's page parameter (BUG-013 to BUG-017).
 */
class BlogCmsFixesTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Storage::fake(BlogMedia::DISK);
        $this->admin = User::factory()->admin()->create();
    }

    /** A real JPEG on disk with these pixel dimensions (fake()->image() is small and in memory). */
    private function photo(int $width, int $height, string $name = 'photo.jpg'): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'bb').'.jpg';
        ini_set('memory_limit', '1G'); // only for drawing the fixture
        $gd = imagecreatetruecolor($width, $height);
        imagefilledrectangle($gd, 0, 0, intdiv($width, 2), intdiv($height, 2), imagecolorallocate($gd, 180, 120, 60));
        imagejpeg($gd, $path, 80);
        imagedestroy($gd);

        return new UploadedFile($path, $name, 'image/jpeg', null, true);
    }

    public function test_an_ordinary_phone_photo_uploads_within_the_default_memory_limit(): void
    {
        // A 24 MP photo decodes to about 96 MB; it used to exhaust the default 128 MB (BUG-013).
        $photo = $this->photo(6000, 4000);
        gc_collect_cycles();
        ini_set('memory_limit', '128M');

        $this->actingAs($this->admin)->post('/admin/blog/media', ['files' => [$photo]])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Image uploaded.');

        $media = BlogMedia::sole();
        $this->assertSame([1920, 1280], [$media->width, $media->height]);
        $this->assertSame([480, 320], array_slice(getimagesizefromstring(Storage::disk(BlogMedia::DISK)->get($media->thumb_path)), 0, 2));
    }

    public function test_an_image_too_large_to_decode_is_refused_and_nothing_is_half_uploaded(): void
    {
        $this->actingAs($this->admin)->post('/admin/blog/media', [
            'files' => [$this->photo(800, 600, 'small.jpg'), $this->photo(9000, 6000, 'huge.jpg')],
        ])->assertSessionHasErrors(['files' => '"huge.jpg" is 9000 x 6000 pixels; the limit is 50 megapixels. Resize it and upload it again.']);

        $this->assertSame(0, BlogMedia::count());
    }

    public function test_upload_limits_follow_the_servers_php_settings(): void
    {
        $limits = BlogMediaStorage::limits();
        $perFile = ini_parse_quantity((string) ini_get('upload_max_filesize'));

        $this->assertSame($perFile > 0 ? min(15 * 1048576, $perFile) : 15 * 1048576, $limits['max_file_bytes']);
        $this->actingAs($this->admin)->get('/admin/blog/media')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('uploadLimits', $limits));
        $this->actingAs($this->admin)->get('/admin/blog/posts/create')
            ->assertInertia(fn (AssertableInertia $page) => $page->where('uploadLimits', $limits));

        // A file PHP cut off (over upload_max_filesize) gets a message naming the limit, not "files.0".
        $broken = new UploadedFile($this->photo(10, 10)->getPathname(), 'big.jpg', 'image/jpeg', UPLOAD_ERR_INI_SIZE, true);
        $this->actingAs($this->admin)->post('/admin/blog/media', ['files' => [$broken]])
            ->assertSessionHasErrors(['files.0' => 'An image is larger than the server accepts ('.BlogMediaStorage::megabytes($limits['max_file_bytes']).' per image).']);
    }

    public function test_the_picker_reaches_older_images_in_steps(): void
    {
        $step = BlogPostController::PICKER_STEP;
        for ($i = 0; $i < $step + 5; $i++) {
            BlogMedia::create([
                'uuid' => fake()->uuid(), 'path' => "p{$i}.jpg", 'thumb_path' => "t{$i}.jpg",
                'width' => 10, 'height' => 10, 'size_bytes' => 1,
            ]);
        }
        $oldest = BlogMedia::orderBy('id')->first();

        // The partial reload the picker makes when it opens.
        $this->actingAs($this->admin)->get('/admin/blog/posts/create')
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->missing('media')
                ->reloadOnly(['media', 'mediaTotal'], fn (AssertableInertia $reload) => $reload
                    ->has('media', $step)
                    ->where('mediaTotal', $step + 5)));

        // "Show more" asks for the next step, which reaches the oldest image (BUG-015).
        $this->actingAs($this->admin)->get('/admin/blog/posts/create?media_limit='.($step * 2))
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->reloadOnly(['media', 'mediaTotal'], fn (AssertableInertia $reload) => $reload
                    ->has('media', $step + 5)
                    ->where('media.'.($step + 4).'.id', $oldest->id)));

        $this->actingAs($this->admin)->get('/admin/blog/posts/create?media_limit=abc')->assertSessionHasErrors('media_limit');
    }

    public function test_category_names_are_unique_ignoring_case(): void
    {
        $decks = BlogCategory::create(['name' => 'Decks', 'slug' => 'decks']);
        $patios = BlogCategory::create(['name' => 'Patios', 'slug' => 'patios']);

        $this->actingAs($this->admin)->post('/admin/blog/categories', ['name' => 'decks'])
            ->assertSessionHasErrors(['name' => 'A category with this name already exists.']); // BUG-016
        $this->actingAs($this->admin)->put("/admin/blog/categories/{$patios->id}", ['name' => 'DECKS'])
            ->assertSessionHasErrors('name');

        // Changing only the case of its own name is fine.
        $this->actingAs($this->admin)->put("/admin/blog/categories/{$decks->id}", ['name' => 'DECKS'])
            ->assertSessionHasNoErrors();
        $this->assertSame(2, BlogCategory::count());
    }

    public function test_the_post_list_validates_its_page_number(): void
    {
        $this->actingAs($this->admin)->get('/admin/blog?page=abc')->assertSessionHasErrors('page'); // BUG-017
        $this->actingAs($this->admin)->get('/admin/blog?page=2')->assertOk();
    }
}
