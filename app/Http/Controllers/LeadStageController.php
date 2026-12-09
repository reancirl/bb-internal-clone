<?php

namespace App\Http\Controllers;

use App\Models\Lead;
use App\Models\LeadStage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class LeadStageController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'funnel' => ['required', Rule::in(Lead::FUNNELS)],
            'label' => ['required', 'string', 'max:80'],
            'color' => ['required', 'string', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'category' => ['required', Rule::in(['open', 'won', 'lost'])],
        ]);

        DB::transaction(function () use ($data) {
            LeadStage::lockConfiguration();
            $lastPosition = LeadStage::where('funnel', $data['funnel'])->max('position');
            LeadStage::create([
                'funnel' => $data['funnel'],
                'label' => $data['label'],
                'color' => $data['color'],
                'reporting_status' => $data['category'] === 'open' ? Lead::STATUS_NEW : $data['category'],
                'position' => $lastPosition + 1,
            ]);
        });

        return back()->with('success', 'Column added.');
    }

    public function update(Request $request, LeadStage $stage): RedirectResponse
    {
        $data = $request->validate([
            'label' => ['required_without_all:color,tracks_turns', 'string', 'max:80'],
            'color' => ['required_without_all:label,tracks_turns', 'string', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'tracks_turns' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($stage, $data) {
            LeadStage::lockConfiguration();
            LeadStage::active()->findOrFail($stage->id)->update($data);
        });

        return back()->with('success', 'Column settings saved.');
    }

    public function reorder(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'funnel' => ['required', Rule::in(Lead::FUNNELS)],
            'stage_ids' => ['required', 'array', 'list'],
            'stage_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        DB::transaction(function () use ($data) {
            LeadStage::lockConfiguration();
            $stages = LeadStage::active()->where('funnel', $data['funnel'])->get()->keyBy('id');
            $ids = array_map('intval', $data['stage_ids']);

            if (count($ids) !== $stages->count() || array_diff($ids, $stages->keys()->all())) {
                throw ValidationException::withMessages(['stage_ids' => 'The columns changed. Reload the board and try again.']);
            }

            foreach ($ids as $position => $id) {
                $stages[$id]->update(['position' => $position]);
            }
        });

        // No flash: the page shows "Columns reordered." itself the moment the column is dropped.
        return back();
    }

    public function restore(LeadStage $stage): RedirectResponse
    {
        DB::transaction(function () use ($stage) {
            LeadStage::lockConfiguration();
            $archived = LeadStage::whereNotNull('archived_at')->find($stage->id);
            if (! $archived) {
                return;
            }

            $lastPosition = LeadStage::active()->where('funnel', $archived->funnel)->max('position');
            $archived->update(['archived_at' => null, 'position' => $lastPosition + 1]);
        });

        return back()->with('success', 'Column restored.');
    }

    public function destroy(Request $request, LeadStage $stage): RedirectResponse
    {
        $data = $request->validate(['replacement_id' => ['nullable', 'integer']]);

        DB::transaction(function () use ($data, $stage, $request) {
            LeadStage::lockConfiguration();
            $stage = LeadStage::active()->findOrFail($stage->id);
            $alternatives = LeadStage::active()->where('funnel', $stage->funnel)->whereKeyNot($stage->id);
            $replacement = isset($data['replacement_id']) ? (clone $alternatives)->find($data['replacement_id']) : null;
            $leads = Lead::where('lead_stage_id', $stage->id);

            if (! $alternatives->exists()) {
                throw ValidationException::withMessages(['replacement_id' => 'Keep at least one column in this funnel.']);
            }

            if ($stage->is_intake && $replacement?->reporting_status !== Lead::STATUS_NEW) {
                throw ValidationException::withMessages(['replacement_id' => 'Choose an Open intake column from this funnel.']);
            }

            if (! $replacement && (isset($data['replacement_id']) || $leads->exists())) {
                throw ValidationException::withMessages(['replacement_id' => 'Choose a destination column from this funnel.']);
            }

            if ($replacement) {
                if ($stage->is_intake) {
                    $replacement->update(['is_intake' => true]);
                }

                $leads->eachById(function (Lead $lead) use ($stage, $replacement, $request) {
                    $lead->moveToStage($replacement);
                    $lead->save();
                    $lead->activities()->create([
                        'user_id' => $request->user()->id,
                        'activity_type' => 'note',
                        'title' => 'Moved to '.$replacement->label,
                        'description' => 'Column archived: '.$stage->label,
                        'completed_at' => now(),
                    ]);
                });
            }

            $stage->update(['archived_at' => now(), 'is_intake' => false]);
        });

        return back()->with('success', 'Column archived.');
    }
}
