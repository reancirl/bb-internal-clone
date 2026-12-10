<?php

namespace Tests\Feature;

use App\Jobs\RebuildStaticSite;
use App\Models\BlogCategory;
use App\Models\BlogMedia;
use App\Models\BlogPost;
use App\Models\User;
use App\Support\BlogMediaStorage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class BlogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Queue::fake();
        Storage::fake(BlogMedia::DISK);
    }

    private function admin(): User
    {
        return User::factory()->admin()->create();
    }

    /** @param  array<string, mixed>  $attributes */
    private function makePost(array $attributes = [], string $status = BlogPost::STATUS_DRAFT): BlogPost
    {
        $post = new BlogPost([
            'title' => 'Deck care in winter',
            'slug' => 'deck-care-in-winter',
            'body' => '<p>Shovel gently.</p>',
            ...$attributes,
        ]);
        $post->setStatus($status);
        $post->save();

        return $post;
    }

    /** @return array<string, mixed> */
    private function form(array $overrides = []): array
    {
        return [
            'title' => 'Choosing siding for Wyoming winters',
            'slug' => '',
            'excerpt' => 'What holds up to wind and cold.',
            'body' => '<p>Fiber cement is a strong choice.</p>',
            'cover_media_id' => null,
            'blog_category_id' => null,
            'tags' => ['siding', 'winter'],
            'seo_title' => '',
            'seo_description' => '',
            'status' => 'draft',
            ...$overrides,
        ];
    }

    public function test_crew_cannot_use_the_blog_admin(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $post = $this->makePost();
        $category = BlogCategory::create(['name' => 'Tips', 'slug' => 'tips']);
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);

        $this->actingAs($crew)->get('/admin/blog')->assertForbidden();
        $this->actingAs($crew)->get('/admin/blog/posts/create')->assertForbidden();
        $this->actingAs($crew)->post('/admin/blog/posts', $this->form())->assertForbidden();
        $this->actingAs($crew)->get("/admin/blog/posts/{$post->id}/edit")->assertForbidden();
        $this->actingAs($crew)->get("/admin/blog/posts/{$post->id}/preview")->assertForbidden();
        $this->actingAs($crew)->put("/admin/blog/posts/{$post->id}", $this->form())->assertForbidden();
        $this->actingAs($crew)->delete("/admin/blog/posts/{$post->id}")->assertForbidden();
        $this->actingAs($crew)->post('/admin/blog/categories', ['name' => 'News'])->assertForbidden();
        $this->actingAs($crew)->put("/admin/blog/categories/{$category->id}", ['name' => 'X'])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/blog/categories/{$category->id}")->assertForbidden();
        $this->actingAs($crew)->get('/admin/blog/media')->assertForbidden();
        $this->actingAs($crew)->post('/admin/blog/media', ['files' => [UploadedFile::fake()->image('b.jpg')]])->assertForbidden();
        $this->actingAs($crew)->patch("/admin/blog/media/{$media->id}", ['alt' => 'x'])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/blog/media/{$media->id}")->assertForbidden();

        $this->assertSame(1, BlogPost::count());
        $this->assertSame(1, BlogMedia::count());
        $this->assertSame('Tips', $category->fresh()->name);
    }

    public function test_guests_are_sent_to_login(): void
    {
        $this->get('/admin/blog')->assertRedirect('/login');
    }

    public function test_admin_sees_the_post_list_with_filters(): void
    {
        $category = BlogCategory::create(['name' => 'Tips', 'slug' => 'tips']);
        $this->makePost(['title' => 'Draft one', 'slug' => 'draft-one']);
        $this->makePost(['title' => 'Live one', 'slug' => 'live-one', 'blog_category_id' => $category->id], BlogPost::STATUS_PUBLISHED);

        $this->actingAs($this->admin())->get('/admin/blog?status=published')->assertInertia(fn ($page) => $page
            ->component('admin/blog/index')
            ->has('posts.data', 1)
            ->where('posts.data.0.title', 'Live one')
            ->where('posts.data.0.category', 'Tips')
            ->where('categories.0.posts_count', 1));
    }

    public function test_post_list_rejects_bad_filters(): void
    {
        $this->actingAs($this->admin())
            ->get('/admin/blog?status=secret&per_page=500')
            ->assertSessionHasErrors(['status', 'per_page']);
    }

    public function test_admin_creates_a_draft_with_a_generated_slug(): void
    {
        $admin = $this->admin();

        $response = $this->actingAs($admin)->post('/admin/blog/posts', $this->form());

        $post = BlogPost::sole();
        $response->assertRedirect("/admin/blog/posts/{$post->id}/edit");
        $this->assertSame('choosing-siding-for-wyoming-winters', $post->slug);
        $this->assertSame(BlogPost::STATUS_DRAFT, $post->status);
        $this->assertNull($post->published_at);
        $this->assertSame(['siding', 'winter'], $post->tags);
        $this->assertSame($admin->id, $post->author_user_id);
        Queue::assertNotPushed(RebuildStaticSite::class);
    }

    public function test_slugs_stay_unique(): void
    {
        $admin = $this->admin();
        $this->makePost(['title' => 'Siding', 'slug' => 'siding']);

        $this->actingAs($admin)->post('/admin/blog/posts', $this->form(['title' => 'Siding']));
        $this->actingAs($admin)->post('/admin/blog/posts', $this->form(['title' => 'Siding!']));

        $this->assertSame(['siding', 'siding-2', 'siding-3'], BlogPost::orderBy('id')->pluck('slug')->all());

        // A slug typed by hand that another post owns is a field error, not a silent rename.
        $this->actingAs($admin)->post('/admin/blog/posts', $this->form(['slug' => 'siding']))
            ->assertSessionHasErrors('slug');
        $this->actingAs($admin)->post('/admin/blog/posts', $this->form(['slug' => 'Bad Slug']))
            ->assertSessionHasErrors('slug');
    }

    public function test_the_body_is_sanitized_before_it_is_stored(): void
    {
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('deck.jpg'), null);
        $body = '<h2 onclick="steal()">Title</h2><script>alert(1)</script>'
            .'<p style="color:red">Text <a href="javascript:alert(1)">bad</a> <a href="https://example.com">good</a></p>'
            .'<img src="https://evil.test/x.png"><img src="'.$media->relativeUrl().'" alt="Deck">'
            .'<iframe src="https://evil.test"></iframe>';

        $this->actingAs($this->admin())->post('/admin/blog/posts', $this->form(['body' => $body]));

        $stored = BlogPost::sole()->body;
        $this->assertStringNotContainsString('<script', $stored);
        $this->assertStringNotContainsString('onclick', $stored);
        $this->assertStringNotContainsString('style=', $stored);
        $this->assertStringNotContainsString('javascript:', $stored);
        $this->assertStringNotContainsString('evil.test', $stored);
        $this->assertStringNotContainsString('<iframe', $stored);
        $this->assertStringContainsString('<h2>Title</h2>', $stored);
        $this->assertStringContainsString('href="https://example.com"', $stored);
        $this->assertStringContainsString('rel="noopener noreferrer"', $stored);
        $this->assertStringContainsString('src="'.$media->relativeUrl().'"', $stored);
    }

    public function test_publishing_needs_a_body_and_stamps_the_date_once(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)
            ->post('/admin/blog/posts', $this->form(['status' => 'published', 'body' => '<p></p>']))
            ->assertSessionHasErrors('body');
        $this->assertSame(0, BlogPost::count());

        $this->travelTo(now()->setDate(2026, 12, 1));
        $this->actingAs($admin)->post('/admin/blog/posts', $this->form(['status' => 'published']))
            ->assertSessionHas('success', 'Post published.');
        $post = BlogPost::sole();
        $firstPublished = $post->published_at->toIso8601String();
        Queue::assertPushed(RebuildStaticSite::class);

        $this->travelTo(now()->setDate(2026, 12, 8));
        $this->actingAs($admin)->put("/admin/blog/posts/{$post->id}", $this->form(['status' => 'draft']))
            ->assertSessionHas('success', 'Post unpublished. It is a draft again.');
        $this->actingAs($admin)->put("/admin/blog/posts/{$post->id}", $this->form(['status' => 'published']));

        $post->refresh();
        $this->assertTrue($post->isPublished());
        $this->assertSame($firstPublished, $post->published_at->toIso8601String());
    }

    public function test_only_changes_to_shown_posts_rebuild_the_site(): void
    {
        $admin = $this->admin();
        $draft = $this->makePost(['slug' => 'draft']);

        $this->actingAs($admin)->put("/admin/blog/posts/{$draft->id}", $this->form());
        $this->actingAs($admin)->delete("/admin/blog/posts/{$draft->id}");
        Queue::assertNotPushed(RebuildStaticSite::class);

        $live = $this->makePost(['slug' => 'live'], BlogPost::STATUS_PUBLISHED);
        $this->actingAs($admin)->delete("/admin/blog/posts/{$live->id}")
            ->assertRedirect('/admin/blog');
        Queue::assertPushed(RebuildStaticSite::class);
        $this->assertSame(0, BlogPost::count());
    }

    public function test_the_rebuild_job_calls_the_deploy_hook_only_when_set(): void
    {
        Http::fake();

        config(['services.static_site.deploy_hook' => null]);
        (new RebuildStaticSite)->handle();
        Http::assertNothingSent();

        config(['services.static_site.deploy_hook' => 'https://hooks.example.test/build/abc']);
        (new RebuildStaticSite)->handle();
        Http::assertSent(fn ($request) => $request->url() === 'https://hooks.example.test/build/abc'
            && $request->method() === 'POST');
    }

    public function test_editor_page_loads_media_only_on_request(): void
    {
        $admin = $this->admin();
        $post = $this->makePost();
        BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), $admin);

        $this->actingAs($admin)->get("/admin/blog/posts/{$post->id}/edit")->assertInertia(fn ($page) => $page
            ->component('admin/blog/edit')
            ->where('post.slug', 'deck-care-in-winter')
            ->missing('media'));

        $this->actingAs($admin)->get("/admin/blog/posts/{$post->id}/edit")->assertInertia(fn ($page) => $page
            ->reloadOnly('media', fn ($reload) => $reload->has('media', 1)));
    }

    public function test_admin_manages_categories(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->post('/admin/blog/categories', ['name' => 'Remodeling Tips']);
        $category = BlogCategory::sole();
        $this->assertSame('remodeling-tips', $category->slug);

        $this->actingAs($admin)->post('/admin/blog/categories', ['name' => 'Remodeling Tips'])
            ->assertSessionHasErrors('name');

        // Renaming keeps the slug so links on the website keep working.
        $this->actingAs($admin)->put("/admin/blog/categories/{$category->id}", ['name' => 'Remodel Tips']);
        $this->assertSame(['Remodel Tips', 'remodeling-tips'], [$category->fresh()->name, $category->fresh()->slug]);

        $post = $this->makePost(['blog_category_id' => $category->id], BlogPost::STATUS_PUBLISHED);
        $this->actingAs($admin)->delete("/admin/blog/categories/{$category->id}");
        $this->assertSame(0, BlogCategory::count());
        $this->assertNull($post->fresh()->blog_category_id);
        Queue::assertPushed(RebuildStaticSite::class);
    }

    public function test_admin_uploads_images_and_they_are_served_publicly(): void
    {
        $admin = $this->admin();

        $this->actingAs($admin)->post('/admin/blog/media', [
            'files' => [UploadedFile::fake()->image('kitchen.png', 3000, 2000), UploadedFile::fake()->image('bath.jpg', 800, 600)],
        ])->assertSessionHas('success', '2 images uploaded.');

        $kitchen = BlogMedia::where('original_name', 'kitchen.png')->sole();
        $this->assertSame([1920, 1280], [$kitchen->width, $kitchen->height]);
        Storage::disk(BlogMedia::DISK)->assertExists([$kitchen->path, $kitchen->thumb_path]);

        auth()->logout();
        $this->get("/blog/media/{$kitchen->uuid}")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg');
        $this->get("/blog/media/{$kitchen->uuid}/thumb")->assertOk();
        $this->get('/blog/media/'.fake()->uuid())->assertNotFound();
        $this->get("/blog/media/{$kitchen->uuid}/huge")->assertNotFound();
    }

    public function test_uploads_must_be_images(): void
    {
        $this->actingAs($this->admin())->post('/admin/blog/media', [
            'files' => [UploadedFile::fake()->create('notes.pdf', 100, 'application/pdf')],
        ])->assertSessionHasErrors('files.0');

        $this->assertSame(0, BlogMedia::count());
    }

    public function test_an_image_in_use_cannot_be_deleted(): void
    {
        $admin = $this->admin();
        $cover = BlogMediaStorage::store(UploadedFile::fake()->image('cover.jpg'), $admin);
        $inline = BlogMediaStorage::store(UploadedFile::fake()->image('inline.jpg'), $admin);
        $unused = BlogMediaStorage::store(UploadedFile::fake()->image('unused.jpg'), $admin);
        $this->makePost(['cover_media_id' => $cover->id, 'body' => '<p><img src="'.$inline->relativeUrl().'"></p>']);

        $this->actingAs($admin)->delete("/admin/blog/media/{$cover->id}")->assertSessionHas('error');
        $this->actingAs($admin)->delete("/admin/blog/media/{$inline->id}")->assertSessionHas('error');
        $this->actingAs($admin)->delete("/admin/blog/media/{$unused->id}")->assertSessionHas('success');

        $this->assertSame(2, BlogMedia::count());
        Storage::disk(BlogMedia::DISK)->assertMissing($unused->path);
    }

    public function test_admin_sets_alt_text(): void
    {
        $media = BlogMediaStorage::store(UploadedFile::fake()->image('a.jpg'), null);

        $this->actingAs($this->admin())->patch("/admin/blog/media/{$media->id}", ['alt' => 'Finished deck at dusk']);

        $this->assertSame('Finished deck at dusk', $media->fresh()->alt);
    }
}
