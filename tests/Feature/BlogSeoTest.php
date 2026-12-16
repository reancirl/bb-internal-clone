<?php

namespace Tests\Feature;

use App\Jobs\RebuildStaticSite;
use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Models\BlogSlugRedirect;
use App\Models\User;
use App\Support\BlogMediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * Old addresses of renamed posts keep working (FEAT-015), and images get alt text from the media
 * library (FEAT-016).
 */
class BlogSeoTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Storage::fake(BlogMedia::DISK);
        config(['services.static_site.url' => 'https://www.buffalobuilt.test']);
        $this->admin = User::factory()->admin()->create();
    }

    /** @param  array<string, mixed>  $attributes */
    private function makePost(array $attributes = [], string $status = BlogPost::STATUS_PUBLISHED): BlogPost
    {
        $post = new BlogPost([
            'title' => 'Deck care in winter',
            'slug' => 'deck-care',
            'body' => '<p>Shovel gently.</p>',
            ...$attributes,
        ]);
        $post->setStatus($status);
        $post->save();

        return $post;
    }

    /** @param  array<string, mixed>  $overrides */
    private function saveAs(BlogPost $post, array $overrides): TestResponse
    {
        return $this->actingAs($this->admin)->put("/admin/blog/posts/{$post->id}", [
            'title' => $post->title,
            'slug' => $post->slug,
            'body' => $post->body,
            'status' => $post->status,
            ...$overrides,
        ]);
    }

    public function test_renaming_a_published_post_redirects_its_old_address(): void
    {
        $post = $this->makePost();

        $this->saveAs($post, ['slug' => 'winter-deck-care'])->assertSessionHasNoErrors();

        $this->assertSame('winter-deck-care', $post->fresh()->slug);
        $this->getJson('/api/blog/posts/deck-care')
            ->assertStatus(301)
            ->assertHeader('Location', route('api.blog.posts.show', 'winter-deck-care'))
            ->assertJsonPath('redirect.slug', 'winter-deck-care')
            ->assertJsonPath('redirect.url', 'https://www.buffalobuilt.test/blog/winter-deck-care');
        $this->getJson('/api/blog/posts/winter-deck-care')->assertOk()->assertJsonPath('data.slug', 'winter-deck-care');
        $this->getJson('/api/blog/redirects')
            ->assertOk()
            ->assertExactJson(['data' => [['from' => '/blog/deck-care', 'to' => '/blog/winter-deck-care']]]);
    }

    public function test_a_draft_that_was_never_public_leaves_no_redirect(): void
    {
        $post = $this->makePost(status: BlogPost::STATUS_DRAFT);

        $this->saveAs($post, ['slug' => 'new-name'])->assertSessionHasNoErrors();

        $this->assertSame(0, BlogSlugRedirect::count());
    }

    public function test_every_old_address_points_at_the_current_one_and_can_be_taken_back(): void
    {
        $post = $this->makePost();
        $this->saveAs($post, ['slug' => 'second']);
        $this->saveAs($post->fresh(), ['slug' => 'third']);

        $this->getJson('/api/blog/redirects')->assertExactJson(['data' => [
            ['from' => '/blog/deck-care', 'to' => '/blog/third'],
            ['from' => '/blog/second', 'to' => '/blog/third'],
        ]]);
        $this->actingAs($this->admin)->get("/admin/blog/posts/{$post->id}/edit")
            ->assertInertia(fn (AssertableInertia $page) => $page->where('post.old_slugs', ['second', 'deck-care']));

        // Going back to the first address removes its redirect and keeps the others.
        $this->saveAs($post->fresh(), ['slug' => 'deck-care']);

        $this->getJson('/api/blog/redirects')->assertExactJson(['data' => [
            ['from' => '/blog/second', 'to' => '/blog/deck-care'],
            ['from' => '/blog/third', 'to' => '/blog/deck-care'],
        ]]);
    }

    public function test_another_post_cannot_take_an_old_address(): void
    {
        $first = $this->makePost();
        $this->saveAs($first, ['slug' => 'renamed']);
        $second = $this->makePost(['title' => 'Other', 'slug' => 'other'], BlogPost::STATUS_DRAFT);

        $this->saveAs($second, ['slug' => 'deck-care'])->assertSessionHasErrors('slug');

        // A generated address skips it too.
        $this->saveAs($second, ['title' => 'Deck care', 'slug' => ''])->assertSessionHasNoErrors();
        $this->assertSame('deck-care-2', $second->fresh()->slug);
    }

    public function test_old_addresses_of_hidden_or_deleted_posts_are_not_found(): void
    {
        $post = $this->makePost();
        $this->saveAs($post, ['slug' => 'renamed']);
        $this->saveAs($post->fresh(), ['status' => 'draft']);

        $this->getJson('/api/blog/posts/deck-care')->assertNotFound();
        $this->getJson('/api/blog/redirects')->assertExactJson(['data' => []]);

        $post->delete();
        $this->assertSame(0, BlogSlugRedirect::count());
    }

    public function test_saving_fills_missing_alt_text_from_the_media_library(): void
    {
        $described = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);
        $described->update(['alt' => 'Deck & railing']);
        $undescribed = BlogMediaStorage::store(UploadedFile::fake()->image('b.jpg'), null);
        $post = $this->makePost(status: BlogPost::STATUS_DRAFT);

        $this->saveAs($post, ['body' => '<p>Text</p>'
            .'<img src="'.$described->relativeUrl().'" alt="">'
            .'<img src="'.$described->relativeUrl().'" alt="Written in the post">'
            .'<img src="'.$undescribed->relativeUrl().'" alt="">'])->assertSessionHasNoErrors();

        // The sanitizer writes a blank alt as a bare `alt`; the filled one replaces it, not doubles it.
        $this->assertSame('<p>Text</p>'
            .'<img alt="Deck &amp; railing" src="'.$described->relativeUrl().'" />'
            .'<img src="'.$described->relativeUrl().'" alt="Written in the post" />'
            .'<img src="'.$undescribed->relativeUrl().'" alt />', $post->fresh()->body);
    }

    public function test_the_feed_uses_alt_text_added_after_the_post_was_saved(): void
    {
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);
        $this->makePost(['body' => '<p>Text</p><img src="'.$media->relativeUrl().'" alt="">']);

        $media->update(['alt' => 'Snow on a cedar deck']);

        $this->getJson('/api/blog/posts/deck-care')
            ->assertOk()
            ->assertJsonPath('data.body_html', '<p>Text</p><picture><source srcset="'.$media->url('webp').'" type="image/webp">'
                .'<img alt="Snow on a cedar deck" src="'.$media->url().'"></picture>');
    }

    public function test_describing_an_image_in_a_published_post_rebuilds_the_site(): void
    {
        $shown = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);
        $draftOnly = BlogMediaStorage::store(UploadedFile::fake()->image('b.jpg'), null);
        $this->makePost(['body' => '<p>Text</p><img src="'.$shown->relativeUrl().'" alt="">']);
        $this->makePost(['slug' => 'draft', 'cover_media_id' => $draftOnly->id], BlogPost::STATUS_DRAFT);

        $this->actingAs($this->admin)->patch("/admin/blog/media/{$draftOnly->id}", ['alt' => 'Draft image']);
        Queue::assertNotPushed(RebuildStaticSite::class);

        $this->actingAs($this->admin)->patch("/admin/blog/media/{$shown->id}", ['alt' => 'Shown image']);
        Queue::assertPushed(RebuildStaticSite::class, 1);
    }
}
