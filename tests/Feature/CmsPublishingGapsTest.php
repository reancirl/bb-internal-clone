<?php

namespace Tests\Feature;

use App\Jobs\RevalidateSitePages;
use App\Models\BlogMedia;
use App\Models\HomeModel;
use App\Models\HomeModelSlugRedirect;
use App\Models\SitePage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CmsPublishingGapsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Storage::fake(BlogMedia::DISK);
        $this->actingAs(User::factory()->admin()->create());
    }

    private function media(): BlogMedia
    {
        Storage::disk(BlogMedia::DISK)->put('cms/photo.jpg', 'photo');

        return BlogMedia::create(['uuid' => fake()->uuid(), 'path' => 'cms/photo.jpg', 'thumb_path' => 'cms/thumb.jpg', 'alt' => 'Old description', 'width' => 800, 'height' => 600, 'size_bytes' => 5]);
    }

    private function page(string $path, BlogMedia $media, bool $published = false): SitePage
    {
        $page = SitePage::create(['path' => $path, 'title' => 'Page', 'draft' => ['nested' => [['photo' => ['media' => $media->uuid]]]]]);
        if ($published) {
            $page->publish();
        }

        return $page;
    }

    public function test_a_photo_in_a_page_draft_cannot_be_deleted(): void
    {
        $media = $this->media();
        $this->page('/draft-page', $media);
        $this->delete(route('admin.blog.media.destroy', $media))->assertSessionHas('error');
        $this->assertModelExists($media);
        Storage::disk(BlogMedia::DISK)->assertExists('cms/photo.jpg');
    }

    public function test_a_published_photo_is_protected_after_it_is_removed_from_the_draft(): void
    {
        $media = $this->media();
        $page = $this->page('/live-page', $media, true);
        $page->update(['draft' => ['nested' => []]]);
        $this->delete(route('admin.blog.media.destroy', $media))->assertSessionHas('error');
        $this->assertModelExists($media);
        $page->unpublish();
        $this->delete(route('admin.blog.media.destroy', $media))->assertSessionHas('success');
        $this->assertModelMissing($media);
    }

    public function test_changing_alt_text_refreshes_published_pages_but_not_drafts(): void
    {
        $media = $this->media();
        $this->page('/live-page', $media, true);
        $this->page('/draft-page', $media);
        $this->patch(route('admin.blog.media.update', $media), ['alt' => 'New description'])->assertSessionHasNoErrors();
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->paths === ['/live-page'] && $job->tags === ['site-pages']);
        Queue::assertPushed(RevalidateSitePages::class, 1);
    }

    public function test_shared_photos_refresh_more_than_twenty_pages_in_valid_batches(): void
    {
        $media = $this->media();
        foreach (range(1, 21) as $number) {
            $this->page('/page-'.$number, $media, true);
        }
        $this->patch(route('admin.blog.media.update', $media), ['alt' => 'Updated'])->assertSessionHasNoErrors();
        Queue::assertPushed(RevalidateSitePages::class, 2);
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => count($job->paths) === 20);
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => count($job->paths) === 1);
    }

    private function rename(HomeModel $model, string $slug): void
    {
        $this->put(route('admin.home-models.update', $model), ['slug' => $slug, 'name' => $model->name, 'sqft' => 900, 'features' => [], 'gallery' => [], 'hidden' => false])
            ->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.submit', $model), ['slug' => $slug, 'name' => $model->name, 'sqft' => 900, 'features' => [], 'gallery' => [], 'hidden' => false])->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model))->assertSessionHasNoErrors();
        $model->refresh();
    }

    public function test_old_model_addresses_follow_chained_renames_and_can_be_reclaimed_by_the_owner(): void
    {
        $model = HomeModel::create(['name' => 'Home', 'slug' => 'original', 'sqft' => 900]);
        $this->rename($model, 'second');
        $this->rename($model, 'third');
        $this->getJson(route('api.home-models.index'))->assertOk()
            ->assertJsonFragment(['slug' => 'original', 'target' => 'third'])
            ->assertJsonFragment(['slug' => 'second', 'target' => 'third']);
        $this->rename($model, 'original');
        $this->assertDatabaseMissing('home_model_slug_redirects', ['slug' => 'original']);
        $this->assertDatabaseHas('home_model_slug_redirects', ['slug' => 'third', 'home_model_id' => $model->id]);
    }

    public function test_other_models_cannot_take_an_old_address_and_deletion_removes_its_redirects(): void
    {
        $model = HomeModel::create(['name' => 'Home', 'slug' => 'old-address', 'sqft' => 900]);
        $this->rename($model, 'new-address');
        $this->post(route('admin.home-models.store'), ['slug' => 'old-address', 'name' => 'Other', 'sqft' => 900, 'features' => [], 'gallery' => []])
            ->assertSessionHasErrors('slug');
        $this->delete(route('admin.home-models.destroy', $model))->assertRedirect();
        $this->assertSame(0, HomeModelSlugRedirect::count());
    }
}
