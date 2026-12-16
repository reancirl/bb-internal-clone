<?php

namespace App\Http\Controllers;

use App\Jobs\RevalidateSitePages;
use App\Models\CmsRevision;
use App\Models\HomeModel;
use App\Models\HomeModelDraft;
use App\Models\SitePage;
use App\Models\SiteRefresh;
use App\Support\CmsHistory;
use App\Support\SiteContent;
use App\Support\SitePageBlocks;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class CmsController extends Controller
{
    public function activity()
    {
        return Inertia::render('admin/cms/activity', ['refreshes' => SiteRefresh::latest('id')->limit(60)->get(['id', 'paths', 'tags', 'state', 'attempts', 'last_error', 'delivered_at', 'created_at', 'updated_at'])]);
    }

    public function revisions(Request $request)
    {
        $data = $request->validate(['type' => ['required', Rule::in(['page', 'model'])], 'id' => ['required', 'integer', 'min:1']]);

        return response()->json(['data' => CmsRevision::with('user:id,name')->where('entity_type', $data['type'])->where('entity_id', $data['id'])->latest('id')->limit(100)->get()->map(fn ($revision) => ['id' => $revision->id, 'action' => $revision->action, 'created_at' => $revision->created_at->toIso8601String(), 'author' => $revision->user?->name ?? 'Import / system'])]);
    }

    public function restore(Request $request, CmsRevision $revision)
    {
        DB::transaction(function () use ($request, $revision) {
            CmsHistory::checkImages($revision->snapshot);
            if ($revision->entity_type === 'page') {
                $page = SitePage::findOrFail($revision->entity_id);
                CmsHistory::lock($request, $page);
                $draft = $revision->snapshot['draft'];
                $page->kind = array_key_exists('values', $draft) ? SitePage::KIND_CONTENT : SitePage::KIND_BUILDER;
                $page->draft = $page->isContent() ? ['values' => SiteContent::clean(SiteContent::definition($page->path), $draft['values'] ?? [])] : SitePageBlocks::clean($draft);
                $page->title = $revision->snapshot['title'];
                $page->has_unpublished_changes = $page->isPublished();
                $page->updated_by_user_id = $request->user()->id;
                $page->save();
                CmsHistory::page($page, 'restore_draft');
            } else {
                $model = HomeModel::findOrFail($revision->entity_id);
                CmsHistory::lock($request, $model);
                $model->save();
                // Restoring content never silently changes a web address or publishes anything.
                $payload = array_intersect_key($revision->snapshot, array_flip($model->getFillable()));
                unset($payload['is_published'], $payload['sort_order']);
                $payload['slug'] = $model->draftRecord?->slug ?? $model->slug;
                HomeModelDraft::updateOrCreate(['home_model_id' => $model->id], ['slug' => $payload['slug'], 'payload' => $payload, 'state' => 'draft', 'submitted_by_user_id' => null]);
                CmsHistory::record('model', $model, 'restore_draft', $payload);
            }
        });

        return back()->with('success', 'Revision restored as a draft. Review it before publishing.');
    }

    public function retry(SiteRefresh $refresh)
    {
        DB::transaction(function () use ($refresh) {
            $current = SiteRefresh::lockForUpdate()->findOrFail($refresh->id);
            abort_unless(in_array($current->state, ['failed', 'unconfigured']), 422, 'This refresh is already queued, running or delivered.');
            $current->update(['state' => 'queued', 'last_error' => null, 'delivered_at' => null]);
            RevalidateSitePages::dispatch($current->paths, $current->tags, $current->id)->afterCommit();
        });

        return back()->with('success', 'Website refresh queued again.');
    }

    public function settings()
    {
        $definition = SiteContent::definition('/website-settings');
        abort_if($definition === null, 404);
        $page = SitePage::firstOrCreate(['path' => '/website-settings'], ['kind' => SitePage::KIND_CONTENT, 'title' => 'Website Settings', 'draft' => ['values' => SiteContent::defaults($definition)]]);

        return to_route('admin.site-pages.edit', $page);
    }
}
