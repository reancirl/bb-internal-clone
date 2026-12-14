<?php

namespace Tests\Feature;

use App\Http\Controllers\SitePageController;
use App\Models\BlogMedia;
use App\Models\SitePage;
use App\Models\User;
use App\Support\BlogMediaStorage;
use App\Support\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * FEAT-018: the website's own pages, with their text, photos and links edited here and their
 * design locked in the website's code.
 */
class SiteContentTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();
        $this->admin = User::factory()->admin()->create();
        $this->artisan('site-pages:import', ['--path' => '/gallery'])->assertSuccessful();
    }

    private function gallery(): SitePage
    {
        return SitePage::where('path', '/gallery')->firstOrFail();
    }

    /** @return array<string, array<string, mixed>> */
    private function values(): array
    {
        return $this->gallery()->draft['values'];
    }

    public function test_every_definition_is_valid_and_its_original_text_passes_the_checks(): void
    {
        $this->assertNotEmpty(SiteContent::definitions());
        $this->assertSame([], SiteContent::definitionProblems());

        foreach (SiteContent::definitions() as $path => $definition) {
            $this->assertSame('seo', $definition['sections'][0]['key'], "$path starts with its search section");
            $this->assertTrue(SitePageController::isReserved($path), "$path cannot be taken by a builder page");
        }
    }

    public function test_the_import_fills_the_page_with_the_text_the_website_shows_today(): void
    {
        $page = $this->gallery();

        $this->assertTrue($page->isContent());
        $this->assertFalse($page->isPublished());
        $this->assertSame('See What We\'ve Built.', $page->draft['values']['hero']['title']);
        $this->assertSame(['media' => '', 'src' => '/images/gallery/custom-log-home-covered-porch-buffalo-wy.webp', 'alt' => 'Covered porch on a custom log home with timber posts and stone accents in Buffalo, Wyoming.'], $page->draft['values']['hero']['image']);
        $this->assertSame(['label' => 'Contact Us', 'href' => '/start-your-build?type=contact'], $page->draft['values']['cta']['button']);
    }

    public function test_the_editor_opens_the_form_with_sections_and_the_original_text(): void
    {
        $this->actingAs($this->admin)->get(route('admin.site-pages.edit', $this->gallery()))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('admin/site-pages/content')
                ->where('page.path', '/gallery')
                ->where('page.values.hero.eyebrow', 'Gallery')
                ->where('sections.1.key', 'hero')
                ->where('defaults.hero.eyebrow', 'Gallery')
                ->has('uploadLimits'));
    }

    public function test_saving_keeps_known_fields_only_and_never_touches_the_live_page(): void
    {
        $page = $this->gallery();
        $page->publish();
        $values = $this->values();
        $values['hero']['title'] = "  See What\nWe Built  ";
        $values['hero']['script'] = '<script>alert(1)</script>';
        $values['extra'] = ['anything' => 'goes'];

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), ['values' => $values])
            ->assertSessionHasNoErrors();

        $page->refresh();
        $this->assertSame('See What We Built', $page->draft['values']['hero']['title']); // one line
        $this->assertArrayNotHasKey('script', $page->draft['values']['hero']);
        $this->assertArrayNotHasKey('extra', $page->draft['values']);
        $this->assertSame('See What We\'ve Built.', $page->published['values']['hero']['title']);
        $this->assertSame(SitePage::STATUS_CHANGED, $page->status());
    }

    public function test_unsafe_links_and_overlong_text_are_refused_by_section_and_field(): void
    {
        $values = $this->values();
        $values['hero']['button']['href'] = 'javascript:alert(1)';
        $values['cta']['title'] = str_repeat('a', 151);
        $values['hero']['image'] = ['media' => '', 'src' => 'https://evil.test/x.jpg', 'alt' => ''];

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $this->gallery()), ['values' => $values])
            ->assertSessionHasErrors([
                'values.hero.button.href' => 'Top of the page: Gold button link must be a site path such as /services, a full https:// address, mailto: or tel:.',
                'values.cta.title' => 'Closing call to action: Heading is longer than 150 characters.',
                'values.hero.image',
            ]);

        $this->assertSame('See What We\'ve Built.', $this->values()['hero']['title']);
    }

    public function test_links_inside_paragraphs_and_list_items_are_checked(): void
    {
        $this->artisan('site-pages:import', ['--path' => '/build-a-home'])->assertSuccessful();
        $page = SitePage::where('path', '/build-a-home')->firstOrFail();
        $values = $page->draft['values'];
        $values['people']['body'] = 'Read [why](javascript:alert(1)).';
        $values['build']['cards'][0]['link']['href'] = 'data:text/html,hi';
        $values['build']['cards'][1]['facts'] = ['One', '', '  Two  '];

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), ['values' => $values])
            ->assertSessionHasErrors(['values.people.body', 'values.build.cards.0.link.href']);

        $values['people']['body'] = "First.\n\n> Highlighted, with [a link](/who-is-jesus) and *italic*.";
        $values['build']['cards'][0]['link']['href'] = '/cornerstone-estates';
        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), ['values' => $values])
            ->assertSessionHasNoErrors();

        $page->refresh();
        $this->assertSame(['One', 'Two'], $page->draft['values']['build']['cards'][1]['facts']); // blank lines dropped
        $this->assertStringContainsString('[a link](/who-is-jesus)', $page->draft['values']['people']['body']);
    }

    public function test_a_choice_field_accepts_only_its_own_options(): void
    {
        $this->artisan('site-pages:import', ['--path' => '/projects'])->assertSuccessful();
        $page = SitePage::where('path', '/projects')->firstOrFail();
        $values = $page->draft['values'];
        $this->assertSame('Build', $values['caseStudies']['items'][0]['category']);

        $values['caseStudies']['items'][0]['category'] = 'Demolish';
        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), ['values' => $values])
            ->assertSessionHasErrors([
                'values.caseStudies.items.0.category' => 'Case studies: Case studies: Case study 1: Filter must be one of the listed options.',
            ]);

        $values['caseStudies']['items'][0]['category'] = 'Remodel';
        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), ['values' => $values])
            ->assertSessionHasNoErrors();
        $this->assertSame('Remodel', $page->refresh()->draft['values']['caseStudies']['items'][0]['category']);
    }

    public function test_publishing_sends_the_values_to_the_website_with_library_images_resolved(): void
    {
        Storage::fake(BlogMedia::DISK);
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('porch.jpg', 1200, 800), null);
        $media->update(['alt' => 'Porch at dusk']);
        $values = $this->values();
        $values['hero']['title'] = 'Our Work';
        $values['hero']['image'] = ['media' => $media->uuid, 'src' => '', 'alt' => ''];

        $this->actingAs($this->admin)->post(route('admin.site-pages.publish', $this->gallery()), ['values' => $values])
            ->assertSessionHasNoErrors();

        $this->getJson('/api/page?path=/gallery')->assertOk()
            ->assertJsonPath('data.kind', 'content')
            ->assertJsonPath('data.values.hero.title', 'Our Work')
            ->assertJsonPath('data.values.hero.image', ['src' => $media->url('webp'), 'alt' => 'Porch at dusk'])
            ->assertJsonPath('data.values.cta.button.label', 'Contact Us')
            ->assertJsonMissingPath('data.blocks');

        // Deleted from the library later: the website falls back to its own photo.
        $media->delete();
        $this->getJson('/api/page?path=/gallery')->assertOk()->assertJsonPath('data.values.hero.image', null);
    }

    public function test_an_unpublished_content_page_is_not_in_the_feed(): void
    {
        $this->getJson('/api/page?path=/gallery')->assertNotFound();
    }

    public function test_a_content_page_keeps_its_address_and_cannot_be_deleted_but_can_be_unpublished(): void
    {
        $page = $this->gallery();
        $page->publish();

        $this->actingAs($this->admin)->patch(route('admin.site-pages.settings', $page), ['path' => '/photos'])->assertForbidden();
        $this->actingAs($this->admin)->delete(route('admin.site-pages.destroy', $page))->assertForbidden();
        $this->assertSame('/gallery', $page->fresh()->path);

        $this->actingAs($this->admin)->post(route('admin.site-pages.unpublish', $page))->assertRedirect();
        $this->assertFalse($page->fresh()->isPublished());
    }

    public function test_crew_cannot_edit_website_content(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);

        $this->actingAs($crew)->get(route('admin.site-pages.edit', $this->gallery()))->assertForbidden();
        $this->actingAs($crew)->put(route('admin.site-pages.update', $this->gallery()), ['values' => $this->values()])->assertForbidden();
    }
}
