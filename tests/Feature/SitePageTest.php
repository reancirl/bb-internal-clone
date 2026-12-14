<?php

namespace Tests\Feature;

use App\Jobs\RevalidateSitePages;
use App\Models\BlogMedia;
use App\Models\SitePage;
use App\Models\User;
use App\Support\BlogMediaStorage;
use App\Support\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/** Website page builder (FEAT-014): drafts, publishing, the block gate, and the public feed. */
class SitePageTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();
        $this->admin = User::factory()->admin()->create();
    }

    /**
     * @param  list<array<string, mixed>>  $content
     * @return array<string, mixed>
     */
    private function data(array $content = [], string $title = 'EIFS'): array
    {
        return [
            'root' => ['props' => ['title' => $title, 'seoTitle' => 'EIFS Installation', 'seoDescription' => 'Exterior wall systems.']],
            'content' => $content,
        ];
    }

    /** @param  array<string, mixed>  $props */
    private function block(string $type, array $props = []): array
    {
        return ['type' => $type, 'props' => ['id' => $type.'-1', ...$props]];
    }

    private function makePage(string $path = '/services/eifs'): SitePage
    {
        return SitePage::create([
            'path' => $path,
            'title' => 'EIFS',
            'draft' => $this->data([$this->block('TextSection', ['title' => 'First version'])]),
        ]);
    }

    public function test_only_admins_reach_the_page_builder(): void
    {
        $page = $this->makePage();
        $crew = User::factory()->create();

        $this->actingAs($crew)->get(route('admin.site-pages.index'))->assertForbidden();
        $this->actingAs($crew)->put(route('admin.site-pages.update', $page), ['data' => $this->data()])->assertForbidden();

        $this->actingAs($this->admin)->get(route('admin.site-pages.index'))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('admin/site-pages/index')
                ->where('pages.0.path', '/services/eifs')
                ->where('pages.0.status', 'draft'));
    }

    public function test_a_new_page_gets_a_tidy_unique_address(): void
    {
        $this->actingAs($this->admin)
            ->post(route('admin.site-pages.store'), ['title' => 'Kitchen', 'path' => 'Services/Kitchen/'])
            ->assertRedirect();

        $page = SitePage::sole();
        $this->assertSame('/services/kitchen', $page->path);
        $this->assertSame('Kitchen', $page->draft['root']['props']['title']);
        $this->assertSame([], $page->draft['content']);

        $this->actingAs($this->admin)
            ->post(route('admin.site-pages.store'), ['title' => 'Again', 'path' => '/services/kitchen'])
            ->assertSessionHasErrors('path');
        $this->actingAs($this->admin)
            ->post(route('admin.site-pages.store'), ['title' => 'Bad', 'path' => '/services/../etc'])
            ->assertSessionHasErrors('path');
        $this->actingAs($this->admin)
            ->post(route('admin.site-pages.store'), ['title' => 'Bad', 'path' => '/Has Spaces'])
            ->assertSessionHasErrors('path');
    }

    public function test_saving_keeps_known_fields_only_and_never_touches_the_live_page(): void
    {
        $page = $this->makePage();
        $page->publish();

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([
                $this->block('CardGrid', [
                    'title' => 'Six reasons',
                    'columns' => '9', // not an option: falls back to the default
                    'tone' => 'neon', // not a tone: falls back to white
                    'onClick' => 'alert(1)', // unknown field: dropped
                    'cards' => [['title' => 'Insulation', 'description' => 'Warm.', 'extra' => 'dropped']],
                ]),
            ], 'EIFS v2'),
        ])->assertRedirect()->assertSessionHasNoErrors();

        $page->refresh();
        $props = $page->draft['content'][0]['props'];
        $this->assertSame('3', $props['columns']);
        $this->assertSame('default', $props['tone']);
        $this->assertArrayNotHasKey('onClick', $props);
        $this->assertSame([['title' => 'Insulation', 'description' => 'Warm.', 'linkLabel' => '', 'href' => '']], $props['cards']);
        $this->assertSame('EIFS v2', $page->title);
        $this->assertSame('changed', $page->status());

        // The website still sees the published version.
        $this->getJson('/api/page?path=/services/eifs')
            ->assertOk()
            ->assertJsonPath('data.title', 'EIFS')
            ->assertJsonPath('data.blocks.0.props.title', 'First version');
        Queue::assertNotPushed(RevalidateSitePages::class);
    }

    public function test_unsafe_or_unknown_content_is_refused_with_reasons(): void
    {
        $page = $this->makePage();

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([
                ['type' => 'Script', 'props' => ['code' => '<script>']],
                $this->block('Hero', [
                    'title' => str_repeat('x', 251),
                    'primaryHref' => 'javascript:alert(1)',
                    'image' => ['src' => '/images/../../.env', 'alt' => ''],
                ]),
            ], ''),
        ])->assertSessionHasErrors([
            'root.title',
            'content.0',
            'content.1.title',
            'content.1.primaryHref',
            'content.1.image',
        ]);

        $this->assertSame('First version', $page->fresh()->draft['content'][0]['props']['title']);
    }

    public function test_links_inside_answers_and_section_names_are_checked(): void
    {
        $page = $this->makePage();

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([
                $this->block('Faq', ['items' => [['question' => 'Safe?', 'answer' => 'Click [here](javascript:alert(1)).']]]),
                $this->block('ImageText', ['anchor' => 'Home Models!']),
            ]),
        ])->assertSessionHasErrors(['content.0.items.0.answer', 'content.1.anchor']);

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([
                $this->block('Faq', ['layout' => 'wide', 'items' => [[
                    'question' => 'Can I tour a home?',
                    'answer' => "**Yes.** [Contact us](/start-your-build?type=contact).\n\n- Weekdays\n- Weekends",
                ]]]),
                $this->block('ImageText', ['anchor' => 'home-models', 'highlight' => '{modelCount} Home Models']),
            ]),
        ])->assertSessionHasNoErrors();

        $content = $page->fresh()->draft['content'];
        $this->assertSame('wide', $content[0]['props']['layout']);
        $this->assertStringContainsString('[Contact us](/start-your-build?type=contact)', $content[0]['props']['items'][0]['answer']);
        $this->assertSame('home-models', $content[1]['props']['anchor']);
        $this->assertSame('{modelCount} Home Models', $content[1]['props']['highlight']);
    }

    public function test_publishing_makes_the_draft_live_and_refreshes_that_address(): void
    {
        $page = $this->makePage();

        $this->getJson('/api/page?path=/services/eifs')->assertNotFound();

        $this->actingAs($this->admin)->post(route('admin.site-pages.publish', $page), [
            'data' => $this->data([$this->block('CallToAction', ['title' => 'Upgrade your exterior', 'buttonHref' => '/start-your-build'])]),
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertSame('published', $page->fresh()->status());
        $this->getJson('/api/page?path=services/eifs/')
            ->assertOk()
            ->assertJsonPath('data.path', '/services/eifs')
            ->assertJsonPath('data.seo.title', 'EIFS Installation')
            ->assertJsonPath('data.blocks.0.type', 'CallToAction')
            ->assertJsonPath('data.blocks.0.props.title', 'Upgrade your exterior');
        $this->getJson('/api/pages')->assertOk()->assertJsonPath('data.0.path', '/services/eifs');

        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->paths === ['/services/eifs']);
    }

    public function test_unpublishing_hands_the_address_back_to_the_website(): void
    {
        $page = $this->makePage();
        $page->publish();

        $this->actingAs($this->admin)->post(route('admin.site-pages.unpublish', $page))->assertRedirect();

        $this->getJson('/api/page?path=/services/eifs')->assertNotFound();
        $this->getJson('/api/pages')->assertOk()->assertJsonCount(0, 'data');
        $this->assertSame('draft', $page->fresh()->status());
        Queue::assertPushed(RevalidateSitePages::class);
    }

    public function test_moving_a_live_page_refreshes_both_addresses(): void
    {
        $page = $this->makePage();
        $page->publish();

        $this->actingAs($this->admin)
            ->patch(route('admin.site-pages.settings', $page), ['path' => '/services/eifs-installation'])
            ->assertSessionHasNoErrors();

        $this->assertSame('/services/eifs-installation', $page->fresh()->path);
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->paths === ['/services/eifs', '/services/eifs-installation']);
    }

    public function test_deleting_a_live_page_refreshes_its_address(): void
    {
        $page = $this->makePage();
        $page->publish();

        $this->actingAs($this->admin)->delete(route('admin.site-pages.destroy', $page))->assertRedirect(route('admin.site-pages.index'));

        $this->assertDatabaseCount('site_pages', 0);
        Queue::assertPushed(RevalidateSitePages::class);
    }

    public function test_images_come_from_the_media_library_or_the_websites_images_folder(): void
    {
        config(['services.static_site.url' => 'https://www.buffalobuilt.test']);
        Storage::fake(BlogMedia::DISK);
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('deck.jpg', 1200, 800), null);
        $media->update(['alt' => 'New deck']);
        $page = $this->makePage();

        $this->actingAs($this->admin)->post(route('admin.site-pages.publish', $page), [
            'data' => $this->data([
                $this->block('Hero', ['title' => 'EIFS', 'image' => ['media' => $media->uuid, 'src' => '', 'alt' => '']]),
                $this->block('Gallery', ['images' => [
                    ['image' => ['media' => '', 'src' => '/images/eifs/wall.webp', 'alt' => 'Finished wall']],
                    ['image' => ['media' => $media->uuid, 'src' => '', 'alt' => 'Deck at dusk']],
                ]]),
            ]),
        ])->assertSessionHasNoErrors();

        $response = $this->getJson('/api/page?path=/services/eifs')->assertOk();
        $hero = $response->json('data.blocks.0.props.image');
        $this->assertSame($media->url(), $hero['url']);
        $this->assertSame($media->url('webp'), $hero['webp_url']);
        $this->assertSame('New deck', $hero['alt']); // blank on the block: the library's alt text
        $this->assertSame(1200, $hero['width']);

        $response->assertJsonPath('data.blocks.1.props.images.0.image.url', '/images/eifs/wall.webp')
            ->assertJsonPath('data.blocks.1.props.images.0.image.alt', 'Finished wall')
            ->assertJsonPath('data.blocks.1.props.images.1.image.alt', 'Deck at dusk');

        // An image deleted from the library afterwards drops out instead of breaking the page.
        $media->delete();
        $this->getJson('/api/page?path=/services/eifs')->assertOk()->assertJsonPath('data.blocks.0.props.image', null);
    }

    public function test_sections_hold_widgets_in_columns_and_the_feed_resolves_their_images(): void
    {
        Storage::fake(BlogMedia::DISK);
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('porch.jpg', 1000, 750), null);
        $page = $this->makePage('/fall-open-house');

        $this->actingAs($this->admin)->post(route('admin.site-pages.publish', $page), [
            'data' => $this->data([
                $this->block('Section', [
                    'layout' => '1-2',
                    'tone' => 'ink',
                    'col1' => [
                        $this->block('Heading', ['text' => 'Open house', 'style' => 'display', 'level' => 'h1', 'extra' => 'dropped']),
                        $this->block('Button', ['label' => 'RSVP', 'href' => '/start-your-build?type=contact', 'style' => 'outline']),
                    ],
                    'col2' => [
                        $this->block('Image', ['image' => ['media' => $media->uuid, 'src' => '', 'alt' => 'Porch'], 'shape' => '3/2']),
                        $this->block('Video', ['url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ']),
                    ],
                ]),
                $this->block('Text', ['text' => 'A widget straight on the page.']),
            ]),
        ])->assertSessionHasNoErrors();

        $section = $this->getJson('/api/page?path=/fall-open-house')->assertOk()->json('data.blocks.0.props');
        $this->assertSame('1-2', $section['layout']);
        $this->assertSame('Open house', $section['col1'][0]['props']['text']);
        $this->assertArrayNotHasKey('extra', $section['col1'][0]['props']);
        $this->assertSame([], $section['col3']);
        $this->assertSame($media->url(), $section['col2'][0]['props']['image']['url']);
        $this->assertSame('Porch', $section['col2'][0]['props']['image']['alt']);
    }

    public function test_columns_take_widgets_only_and_videos_must_be_youtube_or_vimeo(): void
    {
        $page = $this->makePage();

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([
                $this->block('Section', [
                    'col1' => [$this->block('Section'), $this->block('Hero', ['title' => 'Too big for a column'])],
                    'col2' => [$this->block('Video', ['url' => 'https://evil.example/embed.js'])],
                ]),
            ]),
        ])->assertSessionHasErrors(['content.0.col1.0', 'content.0.col1.1', 'content.0.col2.0.url']);
    }

    public function test_addresses_of_website_pages_that_cannot_be_edited_here_are_refused(): void
    {
        foreach (['/', '/about', '/services/eifs', '/blog/some-post', '/find-a-home/home-models/the-outlaw'] as $path) {
            $this->actingAs($this->admin)->post(route('admin.site-pages.store'), ['path' => $path, 'title' => 'X'])
                ->assertSessionHasErrors('path');
        }

        $this->actingAs($this->admin)->post(route('admin.site-pages.store'), ['path' => '/fall-open-house', 'title' => 'Open house'])
            ->assertSessionHasNoErrors();
    }

    public function test_an_image_missing_from_the_library_is_refused(): void
    {
        $page = $this->makePage();

        $this->actingAs($this->admin)->put(route('admin.site-pages.update', $page), [
            'data' => $this->data([$this->block('Hero', ['image' => ['media' => '9b2f5f8e-1d7c-4c39-9a51-2f4b3c1d0e7a', 'alt' => '']])]),
        ])->assertSessionHasErrors('content.0.image');
    }

    public function test_the_feed_validates_the_address_it_is_asked_for(): void
    {
        $this->getJson('/api/page')->assertUnprocessable();
        $this->getJson('/api/page?path=/../../etc/passwd')->assertUnprocessable();
        $this->getJson('/api/page?path[]=x')->assertUnprocessable();
    }

    public function test_the_revalidate_call_reaches_the_website_only_when_configured(): void
    {
        Http::fake();
        config(['services.static_site.url' => null, 'services.static_site.revalidate_secret' => null]);

        (new RevalidateSitePages(['/services/eifs']))->handle();
        Http::assertNothingSent();

        config([
            'services.static_site.url' => 'https://www.buffalobuilt.test/',
            'services.static_site.revalidate_secret' => 'shh',
        ]);
        (new RevalidateSitePages(['/services/eifs']))->handle();

        Http::assertSent(fn ($request) => $request->url() === 'https://www.buffalobuilt.test/api/revalidate'
            && $request->hasHeader('Authorization', 'Bearer shh')
            && $request['paths'] === ['/services/eifs']);
    }

    public function test_the_editor_opens_with_the_draft_and_the_image_picker(): void
    {
        $page = $this->makePage();

        $this->actingAs($this->admin)->get(route('admin.site-pages.edit', $page))
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $p) => $p
                ->component('admin/site-pages/edit')
                ->where('page.path', '/services/eifs')
                ->where('page.data.content.0.props.title', 'First version')
                ->has('uploadLimits')
                ->missing('media'));
    }

    public function test_the_import_command_adds_every_website_page_as_a_content_draft_and_skips_existing_ones(): void
    {
        $total = count(SiteContent::definitions());

        $this->artisan('site-pages:import')
            ->expectsOutputToContain($total.' imported, 0 already there, 0 failed.')
            ->assertSuccessful();

        $this->assertSame(0, SitePage::where('kind', SitePage::KIND_BUILDER)->count());
        $this->assertSame($total, SitePage::where('kind', SitePage::KIND_CONTENT)->count());
        $this->assertSame(0, SitePage::published()->count());

        // The home page and the service pages are edited with their design locked (FEAT-018).
        $eifs = SitePage::where('path', '/services/eifs')->firstOrFail();
        $this->assertTrue($eifs->isContent());
        $this->assertStringStartsWith('/images/', $eifs->draft['values']['hero']['image']['src']);
        $this->assertTrue(SitePage::where('path', '/')->firstOrFail()->isContent());

        $this->artisan('site-pages:import')
            ->expectsOutputToContain('0 imported, '.$total.' already there, 0 failed.')
            ->assertSuccessful();
    }
}
