<?php

namespace App\Http\Controllers;

use App\Models\Lead;
use App\Models\LeadActivity;
use App\Models\LeadStage;
use App\Models\Project;
use App\Models\User;
use App\Support\TakeoffTemplate;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class LeadController extends Controller
{
    public function dashboard(): Response
    {
        return Inertia::render('dashboard', [
            'leads' => Lead::where('funnel', Lead::FUNNEL_GENERAL)->orderByDesc('created_at')->get(),
            'users' => $this->assignableUsers(),
            'recentActivities' => LeadActivity::with(['lead:id,first_name,last_name,status', 'user:id,name'])
                ->whereHas('lead', fn ($query) => $query->where('funnel', Lead::FUNNEL_GENERAL))
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get()
                ->map(fn (LeadActivity $a) => [
                    'id' => $a->id,
                    'lead_id' => $a->lead_id,
                    'lead_name' => $a->lead ? trim($a->lead->first_name.' '.$a->lead->last_name) : 'Lead',
                    'lead_status' => $a->lead?->status ?? 'new',
                    'activity_type' => $a->activity_type,
                    'title' => $a->title,
                    'description' => $a->description,
                    'actor_name' => $a->user->name ?? 'System',
                    'created_at' => $a->created_at?->toISOString(),
                ]),
        ]);
    }

    public function index(Request $request): Response
    {
        $perPage = $request->integer('per_page', 10);
        if (! in_array($perPage, [10, 20, 30], true)) {
            $perPage = 10;
        }

        return Inertia::render('leads/index', [
            'leads' => Lead::orderBy('created_at', 'desc')
                ->paginate($perPage)
                ->withQueryString(),
        ]);
    }

    public function pipeline(Request $request): Response|RedirectResponse
    {
        $funnel = $this->requestedFunnel($request, 'admin.leads.index');

        if ($funnel instanceof RedirectResponse) {
            return $funnel;
        }

        return Inertia::render('admin/leads/index', [
            'leads' => Lead::where('funnel', $funnel)->orderByDesc('created_at')->get(),
            'users' => $this->assignableUsers(),
            'funnel' => $funnel,
            'funnelStages' => LeadStage::active()->get()->groupBy('funnel'),
            'archivedStages' => LeadStage::where('funnel', $funnel)->whereNotNull('archived_at')->latest('archived_at')->orderBy('id')->get(),
        ]);
    }

    public function analytics(Request $request): Response|RedirectResponse
    {
        $funnel = $this->requestedFunnel($request, 'admin.leads.analytics');

        if ($funnel instanceof RedirectResponse) {
            return $funnel;
        }

        return Inertia::render('admin/leads/analytics', [
            'leads' => Lead::where('funnel', $funnel)->orderByDesc('created_at')->get(),
            'users' => $this->assignableUsers(),
            'funnel' => $funnel,
            'stages' => LeadStage::active()->where('funnel', $funnel)->get(),
        ]);
    }

    public function show(Lead $lead): Response
    {
        return Inertia::render('admin/leads/show', [
            'lead' => $lead->load('stage'),
            'funnelStages' => LeadStage::active()->get()->groupBy('funnel'),
            'activities' => $lead->activities()->with('user:id,name')->get()
                ->map(fn (LeadActivity $a) => $this->serializeActivity($a)),
            'users' => $this->assignableUsers(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'string', 'max:50'],
            'build_location' => ['nullable', 'string', 'max:255'],
            'project_details' => ['nullable', 'string'],
            'source' => ['nullable', Rule::in(Lead::SOURCES)],
            'funnel' => ['nullable', Rule::in(Lead::FUNNELS)],
            'status' => ['nullable', Rule::in(Lead::STATUSES)],
            'lead_stage_id' => ['nullable', 'integer'],
            'priority' => ['nullable', Rule::in(Lead::PRIORITIES)],
            'estimated_value_cents' => ['nullable', 'integer', 'min:0'],
            'next_follow_up_date' => ['nullable', 'date'],
            'assigned_to_user_id' => ['nullable', 'exists:users,id'],
        ]);

        DB::transaction(function () use ($request, $data) {
            LeadStage::lockConfiguration();
            $stage = $this->resolveStage($data, $data['funnel'] ?? Lead::FUNNEL_GENERAL);
            $lead = new Lead([
                ...$data,
                'source' => $data['source'] ?? 'other',
                'priority' => $data['priority'] ?? 'medium',
                'submitted_at' => now(),
                'status' => Lead::STATUS_NEW,
            ]);
            $lead->moveToStage($stage);
            $lead->save();

            $lead->activities()->create([
                'user_id' => $request->user()->id,
                'activity_type' => 'note',
                'title' => 'Lead created',
                'description' => 'Lead added to '.$stage->label.'.',
                'completed_at' => now(),
            ]);
        });

        return back()->with('success', 'Lead created.');
    }

    public function update(Request $request, Lead $lead): RedirectResponse
    {
        $data = $request->validate([
            'first_name' => ['sometimes', 'required', 'string', 'max:255'],
            'last_name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255'],
            'phone' => ['sometimes', 'required', 'string', 'max:50'],
            'build_location' => ['sometimes', 'nullable', 'string', 'max:255'],
            'project_details' => ['sometimes', 'nullable', 'string'],
            'source' => ['sometimes', Rule::in(Lead::SOURCES)],
            'funnel' => ['sometimes', Rule::in(Lead::FUNNELS)],
            'status' => ['sometimes', Rule::in(Lead::STATUSES)],
            'lead_stage_id' => ['sometimes', 'required', 'integer'],
            'priority' => ['sometimes', Rule::in(Lead::PRIORITIES)],
            'estimated_value_cents' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'next_follow_up_date' => ['sometimes', 'nullable', 'date'],
            'assigned_to_user_id' => ['sometimes', 'nullable', 'exists:users,id'],
            'turn' => ['sometimes', Rule::in(Lead::TURNS)],
            'lost_reason' => ['sometimes', 'nullable', 'string'],
        ]);

        $message = DB::transaction(function () use ($request, $lead, $data) {
            LeadStage::lockConfiguration();
            $lead = Lead::with('stage')->lockForUpdate()->findOrFail($lead->id);
            $previousFunnel = $lead->funnel;
            $previousStage = $lead->stage;
            $funnel = $data['funnel'] ?? $previousFunnel;
            $stage = $this->resolveStage($data, $funnel, $lead);
            unset($data['status'], $data['lead_stage_id']);
            $lead->fill($data);
            $lead->moveToStage($stage);

            // Handing the turn to either side means someone just replied; going quiet does not.
            if ($lead->isDirty('turn') && $lead->turn !== Lead::TURN_GHOSTED) {
                $lead->recordContact(now());
            }

            $lead->save();
            $message = 'Lead updated.';
            $log = fn (string $title, ?string $description = null) => $lead->activities()->create([
                'user_id' => $request->user()->id,
                'activity_type' => 'note',
                'title' => $title,
                'description' => $description,
                'completed_at' => now(),
            ]);

            if ($lead->wasChanged('assigned_to_user_id')) {
                $assignee = $lead->load('assignedTo')->assignedTo;
                $message = ($assignee ? 'Assigned to '.$assignee->name : 'Unassigned').'.';
                $log(rtrim($message, '.'));
            }

            if ($lead->wasChanged('turn')) {
                $message = 'Marked as '.Lead::TURN_LABELS[$lead->turn].'.';
                $log(rtrim($message, '.'));
            }

            if ($lead->wasChanged('lead_stage_id')) {
                $funnelChanged = $lead->wasChanged('funnel');
                $destination = $funnelChanged ? Lead::FUNNEL_LABELS[$funnel] : $stage->label;
                $log(
                    ($funnelChanged ? 'Moved to ' : 'Stage changed to ').$destination,
                    'Lead moved from '.($previousStage?->label ?? Lead::FUNNEL_LABELS[$previousFunnel]).' to '.$stage->label.'.',
                );
                $message = 'Lead moved to '.$destination.'.';
            }

            return $message;
        });

        return back()->with('success', $message);
    }

    private function resolveStage(array $data, string $funnel, ?Lead $lead = null): LeadStage
    {
        if (isset($data['lead_stage_id'])) {
            $stage = LeadStage::active()->where('funnel', $funnel)->find($data['lead_stage_id']);
        } elseif (isset($data['status']) || ! $lead) {
            $stage = LeadStage::matching($funnel, $data['status'] ?? Lead::STATUS_NEW);
        } elseif ($lead->funnel === $funnel) {
            $stage = $lead->stage ?? LeadStage::matching($funnel, $lead->status);
        } elseif ($lead->stage?->legacy_key || ! $lead->stage) {
            $stage = LeadStage::matching($funnel, $lead->status);
        } else {
            $stage = null;
        }

        return $stage ?? throw ValidationException::withMessages([
            'lead_stage_id' => 'Choose an active column in the destination funnel.',
        ]);
    }

    public function destroy(Lead $lead): RedirectResponse
    {
        $funnel = $lead->funnel;
        $lead->delete();

        return redirect()
            ->route('admin.leads.index', $funnel === Lead::FUNNEL_GENERAL ? [] : ['funnel' => $funnel])
            ->with('success', 'Lead deleted.');
    }

    public function storeActivity(Request $request, Lead $lead): RedirectResponse
    {
        $data = $request->validate([
            'activity_type' => ['required', Rule::in(LeadActivity::TYPES)],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'scheduled_at' => ['nullable', 'date'],
            'completed_at' => ['nullable', 'date'],
        ]);

        DB::transaction(function () use ($request, $lead, $data) {
            $activity = $lead->activities()->create([
                ...$data,
                'user_id' => $request->user()->id,
            ]);

            // A call, email, meeting, or text counts as contact unless it is only scheduled ahead.
            if (in_array($activity->activity_type, Lead::CONTACT_ACTIVITY_TYPES, true)
                && ($activity->completed_at !== null || $activity->scheduled_at === null)) {
                $lead->recordContact($activity->completed_at ?? $activity->created_at);
                $lead->save();
            }
        });

        return back()->with('success', 'Activity logged.');
    }

    /**
     * Guided conversion form, prefilled from the lead. Already-converted leads
     * go straight to their project rather than offering a second conversion.
     */
    public function convertForm(Lead $lead): Response|RedirectResponse
    {
        if ($lead->converted_project_id !== null) {
            return redirect()->route('projects.show', $lead->converted_project_id);
        }

        $client = trim($lead->first_name.' '.$lead->last_name);

        return Inertia::render('admin/leads/convert', [
            'lead' => [
                'id' => $lead->id,
                'client_name' => $client,
                'email' => $lead->email,
                'phone' => $lead->phone,
                'build_location' => $lead->build_location,
                'project_details' => $lead->project_details,
                'estimated_value_cents' => $lead->estimated_value_cents,
            ],
            'suggestedName' => $client.' — '.($lead->build_location ?: 'New build'),
            'dimensionLabels' => Project::DIMENSIONS,
            'statuses' => Project::STATUSES,
            'takeoffLineCount' => count(TakeoffTemplate::lines()),
        ]);
    }

    /**
     * Create the project from the wizard payload. Every field beyond the name
     * is optional, so the one-click path (name only) still works.
     */
    public function convert(Request $request, Lead $lead): RedirectResponse
    {
        if ($lead->converted_project_id !== null) {
            return redirect()->route('projects.show', $lead->converted_project_id);
        }

        $client = trim($lead->first_name.' '.$lead->last_name);

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('projects', 'name')],
            'client_name' => 'nullable|string|max:255',
            'address' => 'nullable|string|max:255',
            'status' => ['sometimes', Rule::in(Project::STATUSES)],
            'start_date' => 'nullable|date',
            'contract_price_cents' => 'nullable|integer|min:0',
            'generate_takeoff' => 'boolean',
            ...array_fill_keys(
                array_map(fn (string $key) => 'dimensions.'.$key, Project::DIMENSION_KEYS),
                'nullable|numeric|min:0|max:9999999',
            ),
        ]);

        $project = DB::transaction(function () use ($request, $lead, $client, $data) {
            $project = Project::create([
                'name' => $data['name'] ?? $client.' — '.($lead->build_location ?: 'New build'),
                'client_name' => $data['client_name'] ?? $client,
                'address' => $data['address'] ?? $lead->build_location ?? '',
                'status' => $data['status'] ?? Project::STATUS_ACTIVE,
                'start_date' => $data['start_date'] ?? null,
                'contract_price_cents' => $data['contract_price_cents'] ?? null,
                ...array_filter(
                    $data['dimensions'] ?? [],
                    fn ($value) => $value !== null && $value !== '',
                ),
            ]);

            // Match ProjectController::store — a converted project should start
            // from the same standard takeoff as a hand-created one.
            if ($request->boolean('generate_takeoff', true)) {
                $sort = 1;
                foreach (TakeoffTemplate::lines() as $line) {
                    $project->takeoffLines()->create([...$line, 'sort' => $sort++]);
                }
            }

            $lead->update(['converted_project_id' => $project->id]);

            $lead->activities()->create([
                'user_id' => $request->user()->id,
                'activity_type' => 'note',
                'title' => 'Converted to project',
                'description' => 'Project "'.$project->name.'" created from this lead.',
                'completed_at' => now(),
            ]);

            return $project;
        });

        return redirect()->route('projects.show', $project)->with('success', 'Project created from lead.');
    }

    /**
     * The board being viewed. An unknown value sends the user back to that
     * board's default funnel instead of rendering a mixed list.
     */
    private function requestedFunnel(Request $request, string $route): string|RedirectResponse
    {
        $funnel = $request->query('funnel', Lead::FUNNEL_GENERAL);

        if (! is_string($funnel) || ! in_array($funnel, Lead::FUNNELS, true)) {
            return redirect()->route($route);
        }

        return $funnel;
    }

    /**
     * @return Collection<int, array{id: int, name: string}>
     */
    private function assignableUsers()
    {
        return User::orderBy('name')->get(['id', 'name']);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeActivity(LeadActivity $activity): array
    {
        return [
            'id' => $activity->id,
            'lead_id' => $activity->lead_id,
            'activity_type' => $activity->activity_type,
            'title' => $activity->title,
            'description' => $activity->description,
            'scheduled_at' => $activity->scheduled_at?->toISOString(),
            'completed_at' => $activity->completed_at?->toISOString(),
            'created_by' => [
                'id' => $activity->user->id ?? 0,
                'name' => $activity->user->name ?? 'System',
            ],
            'created_at' => $activity->created_at->toISOString(),
        ];
    }
}
