<?php

namespace Tests\Feature;

use App\Models\CmsRevision;
use App\Models\HomeModel;
use App\Models\SitePage;
use App\Models\User;
use App\Support\SiteContent;
use App\Support\VisualPages;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class VisualPageRestoreTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        $this->actingAs(User::factory()->admin()->create());
    }

    public function test_original_templates_open_in_the_visual_editor_and_are_not_published_by_import(): void
    {
        $this->artisan('site-pages:import')->assertSuccessful();
        $this->assertCount(10, VisualPages::seeds());
        foreach (VisualPages::seeds() as $path => $seed) {
            $page = SitePage::where('path', $path)->firstOrFail();
            $this->assertFalse($page->isContent());
            $this->assertFalse($page->isPublished());
            $this->assertNotEmpty($page->draft['content']);
            $this->get(route('admin.site-pages.edit', $page))->assertInertia(fn (AssertableInertia $view) => $view->component('admin/site-pages/edit'));
        }
        $this->assertTrue(SitePage::where('path', '/gallery')->firstOrFail()->isContent());
        $this->assertTrue(SitePage::where('path', '/website-settings')->firstOrFail()->isContent());
    }

    private function contentPage(): SitePage
    {
        $values = SiteContent::defaults(SiteContent::definition('/'));
        $values['hero']['title'] = 'Saved office heading';
        $page = SitePage::create(['path' => '/', 'kind' => 'content', 'title' => 'Home', 'draft' => ['values' => $values]]);
        $page->publish();

        return $page;
    }

    public function test_conversion_preserves_live_content_and_archives_the_old_draft_without_touching_models(): void
    {
        $page = $this->contentPage();
        $model = HomeModel::create(['slug' => 'test-home', 'name' => 'Keep this model', 'sqft' => 900]);
        $before = $model->fresh()->getAttributes();
        $oldDraft = $page->draft;
        $this->artisan('site-pages:restore-visual', ['--path' => '/'])->assertSuccessful();
        $page->refresh();
        $this->assertFalse($page->isContent());
        $this->assertSame($oldDraft, $page->published);
        $this->assertTrue($page->has_unpublished_changes);
        $this->assertSame(2, $page->cms_version);
        $backup = CmsRevision::where('action', 'before_visual_restore')->firstOrFail();
        $this->assertSame($oldDraft, $backup->snapshot['draft']);
        $this->assertSame('content', $backup->snapshot['kind']);
        $this->getJson('/api/page?path=%2F')->assertOk()->assertJsonPath('data.kind', 'content')->assertJsonPath('data.values.hero.title', 'Saved office heading');
        $this->getJson('/api/pages')->assertJsonPath('data.0.kind', 'content');
        $this->assertSame($before, $model->fresh()->getAttributes());
        Queue::assertNothingPushed();
        $this->put(route('admin.site-pages.update', $page), ['version' => 1, 'values' => $oldDraft['values']])->assertSessionHasErrors('version');
        $this->post(route('admin.site-pages.publish', $page), ['version' => 2, 'data' => $page->draft])->assertSessionHasNoErrors();
        $this->getJson('/api/page?path=%2F')->assertJsonPath('data.kind', 'builder')->assertJsonPath('data.blocks.0.type', 'PhotoHero');
        $this->getJson('/api/pages')->assertJsonPath('data.0.kind', 'builder');
    }

    public function test_history_can_recover_the_old_form_draft_without_changing_the_published_visual_page(): void
    {
        $page = $this->contentPage();
        $this->artisan('site-pages:restore-visual', ['--path' => '/'])->assertSuccessful();
        $backup = CmsRevision::where('action', 'before_visual_restore')->firstOrFail();
        $page->refresh();
        $this->post(route('admin.site-pages.publish', $page), ['version' => 2, 'data' => $page->draft])->assertSessionHasNoErrors();
        $live = $page->fresh()->published;
        $this->post(route('admin.cms.restore', $backup), ['version' => 3])->assertSessionHasNoErrors();
        $this->assertTrue($page->fresh()->isContent());
        $this->assertSame($live, $page->fresh()->published);
        $this->assertSame('Saved office heading', $page->fresh()->draft['values']['hero']['title']);
        $this->getJson('/api/page?path=%2F')->assertOk()->assertJsonPath('data.kind', 'builder');
    }

    public function test_repeated_imports_and_restore_commands_keep_custom_visual_edits(): void
    {
        $this->artisan('site-pages:restore-visual', ['--path' => '/'])->assertSuccessful();
        $page = SitePage::where('path', '/')->firstOrFail();
        $draft = $page->draft;
        $draft['content'][0]['props']['title'] = 'Custom visual heading';
        $this->put(route('admin.site-pages.update', $page), ['version' => 1, 'data' => $draft])->assertSessionHasNoErrors();
        $this->artisan('site-pages:restore-visual', ['--path' => '/'])->assertSuccessful();
        $this->artisan('site-pages:import')->assertSuccessful();
        $this->assertSame('Custom visual heading', $page->fresh()->draft['content'][0]['props']['title']);
        $count = SitePage::count();
        $this->artisan('site-pages:restore-visual', ['--path' => '/gallery'])->assertFailed();
        $this->assertSame($count, SitePage::count());
    }
}
