<?php

namespace App\Http\Controllers;

use App\Http\Requests\HomeModelRequest;
use App\Models\HomeModel;
use App\Models\SiteSetting;
use App\Support\HomeModels;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Home models and Cornerstone lot counts for the website (FEAT-020). A save goes live at once:
 * the website refreshes every page that lists, counts or prices models.
 */
class HomeModelController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/home-models/index', [
            'models' => HomeModel::ordered()->get()->map(fn (HomeModel $model) => [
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
        $model = DB::transaction(fn () => HomeModel::create([
            ...$request->modelData(),
            'sort_order' => HomeModel::nextSortOrder(),
        ]));
        HomeModels::notifySite();

        return to_route('admin.home-models.edit', $model)->with('success', 'Home model added. A website refresh has been requested.');
    }

    public function edit(Request $request, HomeModel $homeModel): Response
    {
        return $this->form($request, $homeModel);
    }

    public function update(HomeModelRequest $request, HomeModel $homeModel): RedirectResponse
    {
        DB::transaction(fn () => $homeModel->update($request->modelData()));
        HomeModels::notifySite();

        return back()->with('success', 'Saved. A website refresh has been requested.');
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
            'model' => $model === null ? null : [
                'id' => $model->id,
                'slug' => $model->slug,
                'name' => $model->name,
                'collection' => $model->collection,
                'sqft' => $model->sqft,
                'beds' => $model->beds,
                'baths' => $model->baths,
                'garage' => $model->garage,
                'price_from' => $model->price_from_cents === null ? null : $model->price_from_cents / 100,
                'description' => $model->description,
                'features' => $model->features ?? [],
                'image' => $model->image,
                'floor_plan' => $model->floor_plan,
                'gallery' => $model->gallery ?? [],
                'built_label' => $model->built_label,
                'hidden' => $model->hidden,
                'updated_at' => $model->updated_at?->toIso8601String(),
            ],
            'collections' => HomeModel::whereNotNull('collection')->distinct()->orderBy('collection')->pluck('collection'),
            'siteUrl' => $this->siteUrl(),
            ...BlogMediaController::pickerProps($request),
        ]);
    }

    private function siteUrl(): ?string
    {
        $url = rtrim((string) config('services.static_site.url'), '/');

        return $url === '' ? null : $url;
    }
}
