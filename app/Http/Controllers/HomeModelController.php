<?php

namespace App\Http\Controllers;

use App\Http\Requests\HomeModelRequest;
use App\Models\HomeModel;
use App\Models\HomeModelDraft;
use App\Models\SiteSetting;
use App\Support\CmsHistory;
use App\Support\HomeModels;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Home model drafts require admin review and publication. Lot counts and ordering
 * are explicit immediate updates. Published changes request a website refresh.
 */
class HomeModelController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/home-models/index', [
            'models' => HomeModel::with('draftRecord')->ordered()->get()->map(fn (HomeModel $model) => [
                'id' => $model->id,
                'slug' => $model->slug,
                'name' => $model->name,
                'collection' => $model->collection,
                'sqft' => $model->sqft,
                'beds' => $model->beds,
                'baths' => $model->baths,
                'garage' => $model->garage,
                'price_from_cents' => $model->price_from_cents,
                'image' => $model->image,
                'hidden' => $model->hidden,
                ...array_intersect_key($model->draftRecord?->payload ?? [], array_flip(['slug', 'name', 'collection', 'sqft', 'beds', 'baths', 'garage', 'price_from_cents', 'image', 'hidden'])),
                'state' => $model->draftRecord?->state ?? ($model->is_published ? 'published' : 'draft'),
                'is_published' => $model->is_published,
            ]),
            'lots' => SiteSetting::cornerstoneLots(),
            'siteUrl' => $this->siteUrl(),
        ]);
    }

    public function create(Request $request): Response
    {
        return $this->form($request, null);
    }

    public function store(HomeModelRequest $request): RedirectResponse
    {
        $model = DB::transaction(function () use ($request) {
            $payload = $request->modelData();
            $model = HomeModel::create([...$payload, 'sort_order' => HomeModel::nextSortOrder(), 'is_published' => false]);
            HomeModelDraft::create(['home_model_id' => $model->id, 'slug' => $payload['slug'], 'payload' => $payload, 'state' => 'draft']);
            CmsHistory::record('model', $model, 'create_draft', $payload);

            return $model;
        });

        return to_route('admin.home-models.edit', $model)->with('success', 'Model draft added. Submit it for review before publishing.');
    }

    public function edit(Request $request, HomeModel $homeModel): Response
    {
        return $this->form($request, $homeModel);
    }

    public function update(HomeModelRequest $request, HomeModel $homeModel): RedirectResponse
    {
        DB::transaction(fn () => $this->saveDraft($request, $homeModel));

        return back()->with('success', 'Draft saved. The published model has not changed.');
    }

    private function saveDraft(HomeModelRequest $request, HomeModel $model, string $action = 'save_draft'): void
    {
        CmsHistory::lock($request, $model);
        $model->save();
        $payload = $request->modelData();
        HomeModelDraft::updateOrCreate(['home_model_id' => $model->id], ['slug' => $payload['slug'], 'payload' => $payload, 'state' => $action === 'submit_review' ? 'review' : 'draft', 'submitted_by_user_id' => $action === 'submit_review' ? $request->user()->id : null]);
        CmsHistory::record('model', $model, $action, $payload);
    }

    public function submit(HomeModelRequest $request, HomeModel $homeModel): RedirectResponse
    {
        DB::transaction(fn () => $this->saveDraft($request, $homeModel, 'submit_review'));

        return back()->with('success', 'Submitted for review. Any admin may review and publish this version.');
    }

    public function publish(Request $request, HomeModel $homeModel): RedirectResponse
    {
        DB::transaction(function () use ($request, $homeModel) {
            CmsHistory::lock($request, $homeModel);
            $draft = $homeModel->draftRecord()->lockForUpdate()->first();
            if (! $draft || $draft->state !== 'review') {
                throw ValidationException::withMessages(['review' => 'Submit a saved draft for review before publishing.']);
            }
            Validator::make(['slug' => $draft->slug], ['slug' => [Rule::unique('home_models', 'slug')->ignore($homeModel->id), Rule::unique('home_model_slug_redirects', 'slug')->where(fn ($query) => $query->where('home_model_id', '!=', $homeModel->id))]])->validate();
            CmsHistory::checkImages($draft->payload);
            $homeModel->fill($draft->payload)->forceFill(['is_published' => true, 'published_at' => now()])->save();
            CmsHistory::record('model', $homeModel, 'publish', $draft->payload);
            $draft->delete();
            HomeModels::notifySite();
        });

        return back()->with('success', 'Model published. A website refresh has been requested.');
    }

    public function unpublish(Request $request, HomeModel $homeModel): RedirectResponse
    {
        DB::transaction(function () use ($request, $homeModel) {
            CmsHistory::lock($request, $homeModel);
            $homeModel->forceFill(['is_published' => false])->save();
            CmsHistory::record('model', $homeModel, 'unpublish', $homeModel->only($homeModel->getFillable()));
            HomeModels::notifySite();
        });

        return back()->with('success', 'Model unpublished. Its record is kept in the admin.');
    }

    public function destroy(HomeModel $homeModel): RedirectResponse
    {
        $homeModel->delete();
        HomeModels::notifySite();

        return to_route('admin.home-models.index')->with('success', 'Home model deleted.');
    }

    /** Move a model one place up or down in the website's order. */
    public function move(Request $request, HomeModel $homeModel): RedirectResponse
    {
        $direction = $request->validate(['direction' => ['required', 'in:up,down']])['direction'];

        DB::transaction(function () use ($homeModel, $direction) {
            // Renumber first so every model has its own position, then swap with the neighbour.
            $ids = HomeModel::ordered()->lockForUpdate()->pluck('id')->all();
            $index = array_search($homeModel->id, $ids, true);
            $target = $direction === 'up' ? $index - 1 : $index + 1;
            if ($index === false || ! isset($ids[$target])) {
                return;
            }
            [$ids[$index], $ids[$target]] = [$ids[$target], $ids[$index]];
            foreach ($ids as $position => $id) {
                HomeModel::whereKey($id)->update(['sort_order' => $position + 1]);
            }
        });
        HomeModels::notifySite();

        return back();
    }

    /** Cornerstone Estates lot counts ("Only 23 lots left"). */
    public function updateLots(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'total' => ['required', 'integer', 'min:0', 'max:1000'],
            'available' => ['required', 'integer', 'min:0', 'lte:total'],
        ], ['available.lte' => 'Lots available cannot be more than the total.']);

        SiteSetting::put(SiteSetting::CORNERSTONE_LOTS, ['total' => (int) $data['total'], 'available' => (int) $data['available']]);
        HomeModels::notifySite();

        return back()->with('success', 'Lot counts saved. A website refresh has been requested.');
    }

    private function form(Request $request, ?HomeModel $model): Response
    {
        return Inertia::render('admin/home-models/edit', [
            'model' => $this->editable($model),
            'publishedModel' => $model?->is_published ? $model->only($model->getFillable()) : null,
            'collections' => HomeModel::whereNotNull('collection')->distinct()->orderBy('collection')->pluck('collection'),
            'siteUrl' => $this->siteUrl(),
            ...BlogMediaController::pickerProps($request),
        ]);
    }

    private function editable(?HomeModel $model): ?array
    {
        if (! $model) {
            return null;
        }
        $values = $model->draftRecord?->payload ?? $model->only($model->getFillable());

        return [...$values, 'id' => $model->id, 'version' => $model->cms_version, 'state' => $model->draftRecord?->state ?? ($model->is_published ? 'published' : 'draft'), 'is_published' => $model->is_published, 'price_from' => ($values['price_from_cents'] ?? null) === null ? null : $values['price_from_cents'] / 100, 'updated_at' => $model->updated_at?->toIso8601String()];
    }

    private function siteUrl(): ?string
    {
        $url = rtrim((string) config('services.static_site.url'), '/');

        return $url === '' ? null : $url;
    }
}
