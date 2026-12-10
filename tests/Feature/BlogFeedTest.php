<?php

namespace Tests\Feature;

use App\Models\BlogCategory;
use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Support\BlogMediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BlogFeedTest extends TestCase
{
    use RefreshDatabase;

    /** @param  array<string, mixed>  $attributes */
    private function makePost(array $attributes = [], string $status = BlogPost::STATUS_PUBLISHED): BlogPost
    {
        $post = new BlogPost([
            'title' => 'Post',
            'slug' => 'post-'.BlogPost::count(),
            'body' => '<p>Body.</p>',
            ...$attributes,
        ]);
        $post->setStatus($status);
        $post->save();

        return $post;
    }

    public function test_the_feed_lists_only_published_posts_newest_first(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 1));
        $this->makePost(['title' => 'Older', 'slug' => 'older']);
        $this->travelTo(now()->setDate(2026, 12, 5));
        $this->makePost(['title' => 'Newer', 'slug' => 'newer']);
        $this->makePost(['title' => 'Hidden draft', 'slug' => 'hidden'], BlogPost::STATUS_DRAFT);

        $this->getJson('/api/blog/posts')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.slug', 'newer')
            ->assertJsonPath('data.1.slug', 'older')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonMissingPath('data.0.body_html');
    }

    public function test_a_post_is_readable_by_slug_but_a_draft_is_not(): void
    {
        config(['services.static_site.url' => 'https://www.buffalobuilt.test']);
        Storage::fake(BlogMedia::DISK);
        $cover = BlogMediaStorage::store(UploadedFile::fake()->image('cover.jpg', 1200, 800), null);
        $cover->update(['alt' => 'New deck']);
        $category = BlogCategory::create(['name' => 'Decks', 'slug' => 'decks']);
        $this->makePost([
            'title' => 'Deck season',
            'slug' => 'deck-season',
            'excerpt' => 'Plan early.',
            'body' => '<p>Text</p><img src="'.$cover->relativeUrl().'" alt="Deck">',
            'cover_media_id' => $cover->id,
            'blog_category_id' => $category->id,
            'tags' => ['decks'],
        ]);
        $this->makePost(['slug' => 'secret'], BlogPost::STATUS_DRAFT);

        $this->getJson('/api/blog/posts/deck-season')
            ->assertOk()
            ->assertJsonPath('data.title', 'Deck season')
            ->assertJsonPath('data.url', 'https://www.buffalobuilt.test/blog/deck-season')
            ->assertJsonPath('data.category.slug', 'decks')
            ->assertJsonPath('data.tags', ['decks'])
            ->assertJsonPath('data.cover.alt', 'New deck')
            ->assertJsonPath('data.cover.url', $cover->url())
            ->assertJsonPath('data.seo.title', 'Deck season')
            ->assertJsonPath('data.seo.description', 'Plan early.')
            // Media library images become absolute URLs for the website, with their WebP version.
            ->assertJsonPath('data.body_html', '<p>Text</p><picture><source srcset="'.$cover->url('webp').'" type="image/webp">'
                .'<img src="'.$cover->url().'" alt="Deck"></picture>');

        $this->getJson('/api/blog/posts/secret')->assertNotFound();
        $this->getJson('/api/blog/posts/missing')->assertNotFound();
    }

    public function test_the_feed_filters_by_category_and_tag(): void
    {
        $decks = BlogCategory::create(['name' => 'Decks', 'slug' => 'decks']);
        $this->makePost(['slug' => 'a', 'blog_category_id' => $decks->id, 'tags' => ['winter']]);
        $this->makePost(['slug' => 'b', 'tags' => ['summer']]);

        $this->getJson('/api/blog/posts?category=decks')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'a');
        $this->getJson('/api/blog/posts?tag=summer')->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'b');
    }

    public function test_the_feed_validates_its_query(): void
    {
        $this->getJson('/api/blog/posts?per_page=1000')->assertUnprocessable()->assertJsonValidationErrors('per_page');
        $this->getJson('/api/blog/posts?page=0')->assertUnprocessable()->assertJsonValidationErrors('page');
    }

    public function test_categories_count_only_published_posts(): void
    {
        $decks = BlogCategory::create(['name' => 'Decks', 'slug' => 'decks']);
        $this->makePost(['slug' => 'live', 'blog_category_id' => $decks->id]);
        $this->makePost(['slug' => 'draft', 'blog_category_id' => $decks->id], BlogPost::STATUS_DRAFT);

        $this->getJson('/api/blog/categories')
            ->assertOk()
            ->assertJsonPath('data.0', ['name' => 'Decks', 'slug' => 'decks', 'post_count' => 1]);
    }

    public function test_rss_feed_lists_published_posts(): void
    {
        config(['services.static_site.url' => 'https://www.buffalobuilt.test']);
        $this->makePost(['title' => 'Kitchen <ideas> & more', 'slug' => 'kitchen', 'excerpt' => 'Open shelving.']);
        $this->makePost(['title' => 'Unfinished', 'slug' => 'unfinished'], BlogPost::STATUS_DRAFT);

        $response = $this->get('/blog/feed.xml');

        $response->assertOk()->assertHeader('Content-Type', 'application/rss+xml; charset=UTF-8');
        $xml = simplexml_load_string($response->getContent());
        $this->assertNotFalse($xml, 'The feed must be well-formed XML.');
        $this->assertCount(1, $xml->channel->item);
        $this->assertSame('Kitchen <ideas> & more', (string) $xml->channel->item[0]->title);
        $this->assertSame('https://www.buffalobuilt.test/blog/kitchen', (string) $xml->channel->item[0]->link);
    }
}
