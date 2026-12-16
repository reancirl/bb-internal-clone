<?php

namespace Tests\Feature;

use App\Jobs\RevalidateSitePages;
use App\Models\BlogMedia;
use App\Models\HomeModel;
use App\Models\SiteSetting;
use App\Models\User;
use App\Support\HomeModels;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * FEAT-020: the website's home models and Cornerstone lot counts as records here, read by the
 * website from /api/home-models.
 */
class HomeModelTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        Queue::fake();
        $this->admin = User::factory()->admin()->create();
    }

    /** @return array<string, mixed> */
    private function payload(array $overrides = []): array
    {
        return [
            'name' => 'The Test Peak',
            'slug' => 'the-test-peak',
            'collection' => 'The Cabins',
            'sqft' => 1250,
            'beds' => 3,
            'baths' => 2,
            'garage' => 1,
            'price_from' => 349500,
            'description' => 'A test model.',
            'features' => ['Open kitchen', '', '  Covered porch  '],
            'image' => ['media' => '', 'src' => '/images/home-models/test/exterior.webp', 'alt' => 'Exterior'],
            'floor_plan' => null,
            'gallery' => [
                ['media' => '', 'src' => '/images/home-models/test/kitchen.webp', 'alt' => 'Kitchen', 'width' => 1200, 'height' => 800],
            ],
            'built_label' => '',
            'hidden' => false,
            ...$overrides,
        ];
    }

    private function media(): BlogMedia
    {
        return BlogMedia::create([
            'uuid' => fake()->uuid(), 'path' => 'blog/p.jpg', 'thumb_path' => 'blog/t.jpg', 'webp_path' => 'blog/p.webp',
            'width' => 1600, 'height' => 1067, 'size_bytes' => 1, 'alt' => 'Library description',
        ]);
    }

    public function test_the_import_loads_the_websites_models_and_lot_counts_once(): void
    {
        $count = count(json_decode((string) file_get_contents(database_path('data/home-models.json')), true)['models']);

        $this->artisan('home-models:import')->expectsOutputToContain("$count home models imported, 0 already there.")->assertSuccessful();
        $this->artisan('home-models:import')->expectsOutputToContain("0 home models imported, $count already there.")->assertSuccessful();

        $this->assertSame($count, HomeModel::count());
        $this->assertSame(['total' => 25, 'available' => 23], SiteSetting::cornerstoneLots());

        $outlaw = HomeModel::where('slug', 'the-outlaw')->firstOrFail();
        $this->assertSame(32300000, $outlaw->price_from_cents);
        $this->assertSame(1005, $outlaw->sqft);
        $this->assertStringStartsWith('/images/home-models/the-outlaw/', $outlaw->image['src']);
        $this->assertNotEmpty($outlaw->gallery);
        $this->assertTrue(HomeModel::where('slug', 'the-sheep-mountain')->value('hidden'));
    }

    public function test_crew_cannot_manage_home_models(): void
    {
        $crew = User::factory()->create();
        $model = HomeModel::create(['slug' => 'a', 'name' => 'A', 'sqft' => 900]);

        $this->actingAs($crew)->get(route('admin.home-models.index'))->assertForbidden();
        $this->actingAs($crew)->post(route('admin.home-models.store'), $this->payload())->assertForbidden();
        $this->actingAs($crew)->put(route('admin.home-models.update', $model), $this->payload())->assertForbidden();
        $this->actingAs($crew)->put(route('admin.home-models.lots'), ['total' => 1, 'available' => 1])->assertForbidden();
    }

    public function test_an_admin_adds_a_model_with_its_price_in_cents_and_the_website_is_told(): void
    {
        $this->actingAs($this->admin)->get(route('admin.home-models.create'))
            ->assertInertia(fn (AssertableInertia $page) => $page->component('admin/home-models/edit')->where('model', null));

        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload())->assertSessionHasNoErrors();

        $model = HomeModel::where('slug', 'the-test-peak')->firstOrFail();
        $this->assertSame(34950000, $model->price_from_cents);
        $this->assertSame(['Open kitchen', 'Covered porch'], $model->features);
        $this->assertSame(['media' => '', 'src' => '/images/home-models/test/exterior.webp', 'alt' => 'Exterior'], $model->image);
        $this->assertSame(1200, $model->gallery[0]['width']);
        $this->assertFalse($model->is_published);
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models', []);
        Queue::assertNothingPushed();
        $this->post(route('admin.home-models.submit', $model), $this->payload())->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model))->assertSessionHasNoErrors();
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->tags === [HomeModels::SITE_TAG]);
    }

    public function test_bad_input_is_refused_with_the_field_named(): void
    {
        HomeModel::create(['slug' => 'the-outlaw', 'name' => 'The Outlaw', 'sqft' => 1005]);

        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload([
            'slug' => 'the-outlaw',
            'sqft' => 10,
            'image' => ['media' => '', 'src' => 'https://evil.example/x.jpg', 'alt' => ''],
            'gallery' => [['media' => fake()->uuid(), 'src' => '', 'alt' => '']],
        ]))->assertSessionHasErrors(['slug', 'sqft', 'image', 'gallery.0']);

        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload(['slug' => 'Bad Slug!']))
            ->assertSessionHasErrors('slug');

        $this->assertSame(1, HomeModel::count());
        Queue::assertNothingPushed();
    }

    public function test_the_feed_sends_dollars_library_images_and_the_order(): void
    {
        $media = $this->media();
        $second = HomeModel::create(['slug' => 'second', 'name' => 'Second', 'sqft' => 1500, 'sort_order' => 2]);
        HomeModel::create([
            'slug' => 'first', 'name' => 'First', 'sqft' => 900, 'price_from_cents' => 25000000, 'sort_order' => 1,
            'image' => ['media' => $media->uuid, 'src' => '', 'alt' => ''],
            'gallery' => [
                ['media' => $media->uuid, 'src' => '', 'alt' => 'Own words', 'width' => null, 'height' => null],
                ['media' => '', 'src' => '/images/a.webp', 'alt' => 'A', 'width' => 750, 'height' => 500],
            ],
            'hidden' => true,
        ]);
        SiteSetting::put(SiteSetting::CORNERSTONE_LOTS, ['total' => 25, 'available' => 20]);

        $response = $this->getJson(route('api.home-models.index'))->assertOk()
            ->assertJsonPath('data.lots', ['total' => 25, 'available' => 20])
            ->assertJsonPath('data.models.0.slug', 'first')
            ->assertJsonPath('data.models.0.priceFrom', 250000)
            ->assertJsonPath('data.models.0.hidden', true)
            ->assertJsonPath('data.models.0.image.alt', 'Library description')
            ->assertJsonPath('data.models.0.gallery.0.alt', 'Own words')
            ->assertJsonPath('data.models.0.gallery.0.width', 1600)
            ->assertJsonPath('data.models.0.gallery.1', ['src' => '/images/a.webp', 'alt' => 'A', 'width' => 750, 'height' => 500])
            ->assertJsonPath('data.models.1.slug', $second->slug)
            ->assertJsonPath('data.models.1.priceFrom', null);

        $this->assertStringContainsString('/blog/media/'.$media->uuid, $response->json('data.models.0.image.src'));
    }

    public function test_models_move_up_and_down(): void
    {
        $a = HomeModel::create(['slug' => 'a', 'name' => 'A', 'sqft' => 900, 'sort_order' => 1]);
        $b = HomeModel::create(['slug' => 'b', 'name' => 'B', 'sqft' => 900, 'sort_order' => 1]); // same position
        $c = HomeModel::create(['slug' => 'c', 'name' => 'C', 'sqft' => 900, 'sort_order' => 3]);

        $this->actingAs($this->admin)->post(route('admin.home-models.move', $c), ['direction' => 'up'])->assertRedirect();
        $this->assertSame(['a', 'c', 'b'], HomeModel::ordered()->pluck('slug')->all());

        $this->actingAs($this->admin)->post(route('admin.home-models.move', $a), ['direction' => 'up'])->assertRedirect();
        $this->assertSame(['a', 'c', 'b'], HomeModel::ordered()->pluck('slug')->all());

        $this->actingAs($this->admin)->post(route('admin.home-models.move', $a), ['direction' => 'sideways'])->assertSessionHasErrors('direction');
        $this->assertNotNull($b);
    }

    public function test_lot_counts_are_saved_and_cannot_exceed_the_total(): void
    {
        $this->actingAs($this->admin)->put(route('admin.home-models.lots'), ['total' => 25, 'available' => 30])
            ->assertSessionHasErrors('available');

        $this->actingAs($this->admin)->put(route('admin.home-models.lots'), ['total' => 25, 'available' => 22])
            ->assertSessionHasNoErrors();
        $this->assertSame(['total' => 25, 'available' => 22], SiteSetting::cornerstoneLots());
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->tags === [HomeModels::SITE_TAG]);
    }

    public function test_a_library_image_used_by_a_model_cannot_be_deleted(): void
    {
        $media = $this->media();
        $model = HomeModel::create(['slug' => 'a', 'name' => 'A', 'sqft' => 900, 'floor_plan' => ['media' => $media->uuid, 'src' => '', 'alt' => '']]);

        $this->actingAs($this->admin)->delete(route('admin.blog.media.destroy', $media))->assertSessionHas('error');
        $this->assertModelExists($media);

        $model->delete();
        $this->assertFalse($media->isUsedByHomeModel());
    }

    public function test_the_refresh_job_sends_tags_to_the_website(): void
    {
        config(['services.static_site.url' => 'https://site.test', 'services.static_site.revalidate_secret' => 'secret']);
        Http::fake(['site.test/*' => Http::response(['ok' => true])]);

        (new RevalidateSitePages([], [HomeModels::SITE_TAG]))->handle();

        Http::assertSent(fn ($request) => $request->url() === 'https://site.test/api/revalidate'
            && $request['tags'] === ['home-models'] && $request['paths'] === []);
    }

    public function test_an_edit_preserves_cents_and_gallery_captions_in_the_public_feed(): void
    {
        $model = HomeModel::create(['slug' => 'the-test-peak', 'name' => 'Old name', 'sqft' => 900]);
        $payload = $this->payload(['price_from' => 349500.75]);
        $payload['gallery'][0]['caption'] = 'Kitchen and dining';

        $this->actingAs($this->admin)->put(route('admin.home-models.update', $model), $payload)->assertSessionHasNoErrors();
        $this->assertNull($model->fresh()->price_from_cents);
        $this->post(route('admin.home-models.submit', $model), $payload)->assertSessionHasNoErrors();
        $this->post(route('admin.home-models.publish', $model))->assertSessionHasNoErrors();
        $this->assertSame(34950075, $model->fresh()->price_from_cents);
        $this->getJson(route('api.home-models.index'))->assertOk()
            ->assertJsonPath('data.models.0.name', 'The Test Peak')
            ->assertJsonPath('data.models.0.priceFrom', 349500.75)
            ->assertJsonPath('data.models.0.gallery.0.caption', 'Kitchen and dining');
    }

    public function test_deleting_the_last_model_leaves_an_empty_catalogue(): void
    {
        $model = HomeModel::create(['slug' => 'last', 'name' => 'Last', 'sqft' => 900]);
        $this->actingAs($this->admin)->delete(route('admin.home-models.destroy', $model))->assertRedirect();
        $this->getJson(route('api.home-models.index'))->assertOk()->assertJsonPath('data.models', []);
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->tags === [HomeModels::SITE_TAG]);
    }

    public function test_import_preserves_existing_edits_and_gallery_captions(): void
    {
        $this->artisan('home-models:import')->assertSuccessful();
        $model = HomeModel::where('slug', 'the-outlaw')->firstOrFail();
        $model->update(['price_from_cents' => 40000000, 'description' => 'Office edit']);
        SiteSetting::put(SiteSetting::CORNERSTONE_LOTS, ['total' => 25, 'available' => 7]);

        $this->artisan('home-models:import')->assertSuccessful();
        $this->assertSame(40000000, $model->fresh()->price_from_cents);
        $this->assertSame('Office edit', $model->fresh()->description);
        $this->assertSame(7, SiteSetting::cornerstoneLots()['available']);
        $tieHack = HomeModel::where('slug', 'the-tie-hack')->firstOrFail();
        $this->assertSame('Open Living & Kitchen Area', $tieHack->gallery[0]['caption']);
    }

    public function test_model_addresses_cannot_shadow_the_completed_project(): void
    {
        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload(['slug' => 'the-tie-hack-lot-12']))
            ->assertSessionHasErrors('slug');
    }

    public function test_invalid_feature_lists_and_fractional_cents_are_refused(): void
    {
        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload(['features' => 'not a list', 'price_from' => 123.456]))
            ->assertSessionHasErrors(['features', 'price_from']);
        $this->actingAs($this->admin)->post(route('admin.home-models.store'), $this->payload(['features' => [123]]))
            ->assertSessionHasErrors('features.0');
    }

    public function test_updating_a_shared_image_description_refreshes_model_pages(): void
    {
        $media = $this->media();
        HomeModel::create(['slug' => 'a', 'name' => 'A', 'sqft' => 900, 'image' => ['media' => $media->uuid, 'src' => '', 'alt' => '']]);
        $this->actingAs($this->admin)->patch(route('admin.blog.media.update', $media), ['alt' => 'Updated exterior description'])
            ->assertSessionHasNoErrors();
        Queue::assertPushed(RevalidateSitePages::class, fn ($job) => $job->tags === [HomeModels::SITE_TAG]);
        $this->getJson(route('api.home-models.index'))->assertJsonPath('data.models.0.image.alt', 'Updated exterior description');
    }
}
