<?php

namespace Tests\Feature;

use App\Jobs\RebuildStaticSite;
use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Models\User;
use App\Support\BlogMediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * Media library images also come as WebP, and the feed offers both (FEAT-017).
 */
class BlogWebpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Storage::fake(BlogMedia::DISK);
    }

    /** An image as it was stored before WebP renditions existed: JPEGs only. */
    private function legacyImage(): BlogMedia
    {
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('old.jpg', 1200, 800), null);
        Storage::disk(BlogMedia::DISK)->delete([$media->webp_path, $media->webp_thumb_path]);
        $media->update(['webp_path' => null, 'webp_thumb_path' => null]);

        return $media;
    }

    public function test_uploads_store_and_serve_webp_versions(): void
    {
        $this->actingAs(User::factory()->admin()->create())->post('/admin/blog/media', [
            'files' => [UploadedFile::fake()->image('deck.png', 2400, 1600)],
        ])->assertSessionHasNoErrors();

        $media = BlogMedia::sole();
        $disk = Storage::disk(BlogMedia::DISK);
        $disk->assertExists([$media->path, $media->thumb_path, $media->webp_path, $media->webp_thumb_path]);
        $this->assertSame('image/webp', $disk->mimeType($media->webp_path));
        $this->assertSame([1920, 1280], array_slice(getimagesizefromstring($disk->get($media->webp_path)), 0, 2));
        $this->assertSame([480, 320], array_slice(getimagesizefromstring($disk->get($media->webp_thumb_path)), 0, 2));

        auth()->logout();
        $this->get("/blog/media/{$media->uuid}/webp")->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->get("/blog/media/{$media->uuid}/thumb-webp")->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->get("/blog/media/{$media->uuid}")->assertOk()->assertHeader('Content-Type', 'image/jpeg');

        $media->delete();
        $disk->assertMissing([$media->webp_path, $media->webp_thumb_path]);
    }

    public function test_the_feed_offers_webp_for_covers_and_body_images(): void
    {
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);
        $legacy = $this->legacyImage();
        $post = new BlogPost([
            'title' => 'Deck care',
            'slug' => 'deck-care',
            'cover_media_id' => $media->id,
            'body' => '<img src="'.$media->relativeUrl('thumb').'" alt="Small">'
                .'<img src="'.$legacy->relativeUrl().'" alt="Old">',
        ]);
        $post->setStatus(BlogPost::STATUS_PUBLISHED);
        $post->save();

        $this->getJson('/api/blog/posts/deck-care')
            ->assertOk()
            ->assertJsonPath('data.cover.webp_url', $media->url('webp'))
            ->assertJsonPath('data.cover.webp_thumb_url', $media->url('thumb-webp'))
            // A thumbnail gets the WebP thumbnail; an image without WebP stays a plain <img>.
            ->assertJsonPath('data.body_html', '<picture><source srcset="'.$media->url('thumb-webp').'" type="image/webp">'
                .'<img src="'.$media->url('thumb').'" alt="Small"></picture>'
                .'<img src="'.$legacy->url().'" alt="Old">');

        $this->get("/blog/media/{$legacy->uuid}/webp")->assertNotFound();
    }

    public function test_the_backfill_converts_old_images_once_and_rebuilds_the_site(): void
    {
        $legacy = $this->legacyImage();

        $this->artisan('blog:media-webp')->expectsOutput('1 image(s) converted, 0 failed.')->assertSuccessful();

        $legacy->refresh();
        $this->assertTrue($legacy->hasWebp());
        Storage::disk(BlogMedia::DISK)->assertExists([$legacy->webp_path, $legacy->webp_thumb_path]);
        Queue::assertPushed(RebuildStaticSite::class, 1);

        $this->artisan('blog:media-webp')->expectsOutput('0 image(s) converted, 0 failed.')->assertSuccessful();
        Queue::assertPushed(RebuildStaticSite::class, 1);
    }
}
