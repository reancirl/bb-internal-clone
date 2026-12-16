<?php

namespace Tests\Feature;

use App\Jobs\RevalidateSitePages;
use App\Models\BlogMedia;
use App\Models\CmsRevision;
use App\Models\HomeModel;
use App\Models\SitePage;
use App\Models\SiteRefresh;
use App\Models\User;
use App\Support\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class CmsWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        $this->actingAs(User::factory()->admin()->create());
    }

    private function model(): HomeModel
    {
        return HomeModel::create(['slug' => 'peak', 'name' => 'Published peak', 'sqft' => 900]);
    }

    private function payload(array $extra = []): array
    {
        return [...['slug' => 'peak', 'name' => 'Reviewed peak', 'sqft' => 1200, 'features' => [], 'gallery' => [], 'hidden' => false], ...$extra];
    }

    public function test_drafts_stay_private_and_the_same_admin_can_review_and_publish(): void
    {
        $model = $this->model();
        $this->put(route('admin.home-models.update', $model), $this->payload(['version' => 1]))->assertSessionHasNoErrors();
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models.0.name', 'Published peak');
        Queue::assertNothingPushed();
        $this->post(route('admin.home-models.publish', $model), ['version' => 2])->assertSessionHasErrors('review');
        $this->post(route('admin.home-models.submit', $model), $this->payload(['version' => 2]))->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model), ['version' => 3])->assertSessionHasNoErrors();
        $this->assertNull($model->fresh()->draftRecord);
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models.0.name', 'Reviewed peak');
        Queue::assertPushed(RevalidateSitePages::class, 1);
        $this->assertDatabaseHas('cms_revisions', ['entity_type' => 'model', 'action' => 'publish', 'user_id' => auth()->id()]);
    }

    public function test_another_admin_may_publish_but_an_edit_requires_review_again(): void
    {
        $model = $this->model();
        $this->post(route('admin.home-models.submit', $model), $this->payload())->assertSessionHasNoErrors();
        $this->put(route('admin.home-models.update', $model), $this->payload(['name' => 'Changed after review']))->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model))->assertSessionHasErrors('review');
        $this->post(route('admin.home-models.submit', $model), $this->payload())->assertSessionHasNoErrors();
        $this->actingAs(User::factory()->admin()->create())->post(route('admin.home-models.publish', $model))->assertSessionHasNoErrors();
        $this->assertSame('Reviewed peak', $model->fresh()->name);
    }

    public function test_a_stale_editor_cannot_overwrite_or_publish_a_newer_draft(): void
    {
        $model = $this->model();
        $this->post(route('admin.home-models.submit', $model), $this->payload(['version' => 1]))->assertSessionHasNoErrors();
        $this->put(route('admin.home-models.update', $model), $this->payload(['version' => 1, 'name' => 'Stale']))->assertSessionHasErrors('version');
        $this->post(route('admin.home-models.publish', $model), ['version' => 1])->assertSessionHasErrors('version');
        $this->assertSame('Reviewed peak', $model->fresh()->draftRecord->payload['name']);
        $this->assertSame(2, $model->fresh()->cms_version);
        $this->assertSame('Published peak', $model->fresh()->name);
    }

    public function test_model_history_restores_a_private_draft_and_keeps_the_address(): void
    {
        $model = $this->model();
        $this->post(route('admin.home-models.submit', $model), $this->payload(['slug' => 'new-peak']))->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model))->assertSessionHasNoErrors();
        $initial = CmsRevision::where('action', 'initial_version')->firstOrFail();
        $this->post(route('admin.cms.restore', $initial), ['version' => 3])->assertSessionHasNoErrors();
        $model->refresh();
        $this->assertSame('Reviewed peak', $model->name);
        $this->assertSame('new-peak', $model->draftRecord->slug);
        $this->assertSame('Published peak', $model->draftRecord->payload['name']);
        $this->assertSame('draft', $model->draftRecord->state);
    }

    public function test_page_conflicts_and_restores_leave_the_live_content_unchanged(): void
    {
        $page = SitePage::create(['path' => '/test-page', 'title' => 'Original', 'draft' => SitePage::emptyData('Original')]);
        $page->publish();
        $data = SitePage::emptyData('New heading');
        $this->put(route('admin.site-pages.update', $page), ['version' => 1, 'data' => $data])->assertSessionHasNoErrors();
        $this->put(route('admin.site-pages.update', $page), ['version' => 1, 'data' => SitePage::emptyData('Stale')])->assertSessionHasErrors('version');
        $this->assertSame('New heading', $page->fresh()->title);
        $live = $page->fresh()->published;
        $initial = CmsRevision::where('entity_type', 'page')->where('action', 'initial_version')->firstOrFail();
        $this->post(route('admin.cms.restore', $initial), ['version' => 2])->assertSessionHasNoErrors();
        $this->assertSame('Original', $page->fresh()->title);
        $this->assertSame($live, $page->fresh()->published);
        $this->assertTrue($page->fresh()->has_unpublished_changes);
    }

    public function test_deleted_revision_images_are_refused_and_draft_images_are_protected(): void
    {
        $model = $this->model();
        $media = BlogMedia::create(['uuid' => fake()->uuid(), 'path' => 'test.jpg', 'thumb_path' => 'thumb.jpg', 'alt' => 'Photo', 'width' => 800, 'height' => 600, 'size_bytes' => 1]);
        $this->put(route('admin.home-models.update', $model), $this->payload(['image' => ['media' => $media->uuid, 'src' => '', 'alt' => '']]))->assertSessionHasNoErrors();
        $this->delete(route('admin.blog.media.destroy', $media))->assertSessionHas('error');
        $this->assertModelExists($media);
        $revision = CmsRevision::where('action', 'save_draft')->firstOrFail();
        $media->delete();
        $this->post(route('admin.cms.restore', $revision))->assertSessionHasErrors('revision');
        $this->assertSame(2, $model->fresh()->cms_version);
    }

    public function test_delivery_records_success_missing_configuration_and_safe_failure_details(): void
    {
        config(['services.static_site.url' => '', 'services.static_site.revalidate_secret' => '']);
        $missing = new RevalidateSitePages(['/about']);
        $missing->handle();
        $this->assertSame('unconfigured', SiteRefresh::findOrFail($missing->refreshId)->state);
        config(['services.static_site.url' => 'https://website.test', 'services.static_site.revalidate_secret' => 'private-token']);
        Http::fake(['*' => Http::sequence()->push(['ok' => true])->push('private-token remote-sensitive-body', 500)]);
        $success = new RevalidateSitePages(['/about']);
        $success->handle();
        $this->assertDatabaseHas('site_refreshes', ['id' => $success->refreshId, 'state' => 'delivered', 'attempts' => 1]);
        $this->assertNotNull(SiteRefresh::find($success->refreshId)->delivered_at);
        $failed = new RevalidateSitePages(['/about']);
        try {
            $failed->handle();
            $this->fail('Expected HTTP failure');
        } catch (RequestException $e) {
            $failed->failed($e);
        }
        $row = SiteRefresh::findOrFail($failed->refreshId);
        $this->assertSame('failed', $row->state);
        $this->assertStringContainsString('HTTP 500', $row->last_error);
        $this->assertStringNotContainsString('private-token', $row->last_error);
        $this->post(route('admin.cms.retry', $row))->assertSessionHasNoErrors();
        $this->assertSame('queued', $row->fresh()->state);
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->refreshId === $row->id);
        $this->post(route('admin.cms.retry', $row))->assertUnprocessable();
    }

    public function test_cms_workflow_and_history_are_admin_only(): void
    {
        $model = $this->model();
        $this->actingAs(User::factory()->create());
        foreach (['submit', 'publish', 'unpublish'] as $action) {
            $this->post(route('admin.home-models.'.$action, $model), $this->payload())->assertForbidden();
        }
        $this->get(route('admin.cms.activity'))->assertForbidden();
        $this->getJson(route('admin.cms.revisions', ['type' => 'model', 'id' => $model->id]))->assertForbidden();
        $this->get(route('admin.website-settings'))->assertForbidden();
    }

    public function test_schema_expansion_keeps_existing_edits_and_explicitly_empty_collections(): void
    {
        $def = SiteContent::definition('/gallery');
        $old = ['seo' => ['title' => 'Office title'], 'collections' => ['items' => []]];
        $values = SiteContent::withDefaults($def, $old);
        $this->assertSame('Office title', $values['seo']['title']);
        $this->assertSame([], $values['collections']['items']);
        $this->assertNotEmpty(SiteContent::clean($def, [])['collections']['items']);
        $feed = SiteContent::forFeed($def, ['seo' => ['title' => 'Older published page']]);
        $this->assertCount(36, $feed['collections']['items']);
        $this->assertSame('Older published page', $feed['seo']['title']);
    }

    public function test_nested_collections_addresses_and_map_coordinates_are_validated(): void
    {
        $def = SiteContent::definition('/gallery');
        $values = SiteContent::defaults($def);
        $values['collections']['items'][1]['slug'] = $values['collections']['items'][0]['slug'];
        $values['collections']['items'][0]['photos'][0]['width'] = -1;
        $page = SitePage::create(['path' => '/gallery', 'title' => 'Gallery', 'kind' => 'content', 'draft' => ['values' => SiteContent::defaults($def)]]);
        $this->put(route('admin.site-pages.update', $page), ['values' => $values])->assertSessionHasErrors(['values.collections.items.1.slug', 'values.collections.items.0.photos.0.width']);
        $this->assertSame(1, $page->fresh()->cms_version);
        $def = SiteContent::definition('/cornerstone-estates');
        $values = SiteContent::defaults($def);
        $values['map']['landmarks'][0]['top'] = 150;
        $page = SitePage::create(['path' => '/cornerstone-estates', 'title' => 'Map', 'kind' => 'content', 'draft' => ['values' => SiteContent::defaults($def)]]);
        $this->put(route('admin.site-pages.update', $page), ['values' => $values])->assertSessionHasErrors('values.map.landmarks.0.top');
    }

    public function test_unpublished_models_leave_the_feed_and_keep_history_for_republication(): void
    {
        $model = $this->model();
        $this->post(route('admin.home-models.unpublish', $model), ['version' => 1])->assertSessionHasNoErrors();
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models', []);
        $this->post(route('admin.home-models.submit', $model), $this->payload(['version' => 2]))->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model), ['version' => 3])->assertSessionHasNoErrors();
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models.0.name', 'Reviewed peak');
        $this->getJson(route('admin.cms.revisions', ['type' => 'model', 'id' => $model->id]))->assertOk()->assertJsonFragment(['action' => 'unpublish']);
    }
}
