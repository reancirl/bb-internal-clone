<?php

namespace App\Http\Controllers;

use App\Models\DailyLog;
use App\Models\Project;
use App\Support\DailyLogPhotoStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DailyLogController extends Controller
{
    /**
     * Global feed across all projects — the office's morning review.
     */
    public function index(Request $request): Response
    {
        $projectId = $request->integer('project') ?: null;

        $logs = DailyLog::query()
            ->with(DailyLog::CARD_RELATIONS)
            ->when($projectId, fn ($q) => $q->where('project_id', $projectId))
            ->orderByDesc('log_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (DailyLog $log) => $log->toCard($request->user()));

        return Inertia::render('daily-logs/index', [
            'logs' => $logs,
            'projects' => Project::orderBy('name')->get(['id', 'name']),
            'filters' => ['project' => $projectId],
            'weatherOptions' => DailyLog::WEATHER_OPTIONS,
        ]);
    }

    /**
     * The Daily Logs tab of one project.
     */
    public function forProject(Request $request, Project $project): Response
    {
        $logs = $project->dailyLogs()
            ->with(DailyLog::CARD_RELATIONS)
            ->orderByDesc('log_date')
            ->orderByDesc('id')
            ->paginate(20)
            ->through(fn (DailyLog $log) => $log->toCard($request->user()));

        return Inertia::render('projects/daily-logs', [
            'project' => $project->only(['id', 'name', 'client_name', 'address', 'status']),
            'logs' => $logs,
            'weatherOptions' => DailyLog::WEATHER_OPTIONS,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'project_id' => ['required', 'exists:projects,id'],
            'log_date' => ['required', 'date'],
            'notes' => ['required', 'string'],
            'weather' => ['nullable', Rule::in(DailyLog::WEATHER_OPTIONS)],
            'temperature_f' => ['nullable', 'integer', 'between:-60,130'],
            'crew_present' => ['nullable', 'string', 'max:255'],
            'issues' => ['nullable', 'string'],
            ...DailyLogPhotoStorage::rules(),
        ]);

        $log = DailyLog::create([
            ...collect($data)->except('photos')->all(),
            'user_id' => $request->user()->id,
        ]);

        if ($request->hasFile('photos')) {
            DailyLogPhotoStorage::attach($log, $request->file('photos'), $request->user());
        }

        return back()->with('success', 'Daily log added.');
    }

    public function update(Request $request, DailyLog $dailyLog): RedirectResponse
    {
        abort_unless($dailyLog->editableBy($request->user()), 403);

        $data = $request->validate([
            'log_date' => ['sometimes', 'required', 'date'],
            'notes' => ['sometimes', 'required', 'string'],
            'weather' => ['sometimes', 'nullable', Rule::in(DailyLog::WEATHER_OPTIONS)],
            'temperature_f' => ['sometimes', 'nullable', 'integer', 'between:-60,130'],
            'crew_present' => ['sometimes', 'nullable', 'string', 'max:255'],
            'issues' => ['sometimes', 'nullable', 'string'],
        ]);

        $dailyLog->update($data);

        return back()->with('success', 'Daily log updated.');
    }

    public function destroy(Request $request, DailyLog $dailyLog): RedirectResponse
    {
        abort_unless($dailyLog->editableBy($request->user()), 403);

        $dailyLog->delete();

        return back()->with('success', 'Daily log deleted.');
    }
}
