<?php

namespace Tests\Feature;

use App\Models\Lead;
use App\Models\LeadStage;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class LeadPipelineTest extends TestCase
{
    use RefreshDatabase;

    private function makeLead(array $attributes = []): Lead
    {
        return Lead::create([
            'first_name' => 'John',
            'last_name' => 'Staebler',
            'email' => 'john@example.com',
            'phone' => '(307) 555-0101',
            'source' => 'website',
            'submitted_at' => now(),
            ...$attributes,
        ]);
    }

    public function test_admin_can_view_pipeline(): void
    {
        $admin = User::factory()->admin()->create();
        $this->makeLead();

        $this->actingAs($admin)
            ->get('/admin/leads')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('admin/leads/index')
                ->has('leads', 1)
                ->where('funnel', Lead::FUNNEL_GENERAL)
                ->has('users'));
    }

    public function test_crew_cannot_view_pipeline(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);

        $this->actingAs($crew)->get('/admin/leads')->assertForbidden();
    }

    public function test_admin_can_create_lead_and_creation_is_logged(): void
    {
        $admin = User::factory()->admin()->create();

        $response = $this->actingAs($admin)->post('/admin/leads', [
            'first_name' => 'Maria',
            'last_name' => 'Gonzales',
            'email' => 'maria@example.com',
            'phone' => '(307) 555-0102',
            'priority' => 'high',
            'source' => 'referral',
            'estimated_value_cents' => 4500000,
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $lead = Lead::firstWhere('email', 'maria@example.com');
        $this->assertNotNull($lead);
        $this->assertSame(Lead::STATUS_NEW, $lead->status);
        $this->assertSame(Lead::FUNNEL_GENERAL, $lead->funnel);
        $this->assertSame('high', $lead->priority);
        $this->assertSame(1, $lead->activities()->count());
    }

    public function test_status_change_sets_won_timestamp_and_logs_activity(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead(['status' => Lead::STATUS_PROPOSAL_SENT]);

        $this->actingAs($admin)
            ->patch("/admin/leads/{$lead->id}", ['status' => Lead::STATUS_WON])
            ->assertRedirect();

        $lead->refresh();
        $this->assertSame(Lead::STATUS_WON, $lead->status);
        $this->assertNotNull($lead->won_at);
        $this->assertNull($lead->lost_at);
        $this->assertSame(1, $lead->activities()->count());
    }

    public function test_invalid_status_is_rejected(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead();

        $this->actingAs($admin)
            ->from('/admin/leads')
            ->patch("/admin/leads/{$lead->id}", ['status' => 'bogus'])
            ->assertSessionHasErrors('status');
    }

    public function test_admin_can_log_activity(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead();

        $this->actingAs($admin)
            ->post("/admin/leads/{$lead->id}/activities", [
                'activity_type' => 'call',
                'title' => 'Initial contact call',
                'description' => 'Discussed scope.',
                'completed_at' => now()->toISOString(),
            ])
            ->assertRedirect();

        $activity = $lead->activities()->first();
        $this->assertNotNull($activity);
        $this->assertSame('call', $activity->activity_type);
        $this->assertSame($admin->id, $activity->user_id);
    }

    public function test_convert_creates_project_once_and_links_it(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead([
            'status' => Lead::STATUS_WON,
            'won_at' => now(),
            'build_location' => 'Buffalo, WY',
        ]);

        $this->actingAs($admin)
            ->post("/admin/leads/{$lead->id}/convert")
            ->assertRedirect();

        $lead->refresh();
        $this->assertNotNull($lead->converted_project_id);
        $project = Project::find($lead->converted_project_id);
        $this->assertSame('John Staebler', $project->client_name);

        // Converting again must not create a second project.
        $this->actingAs($admin)->post("/admin/leads/{$lead->id}/convert")->assertRedirect();
        $this->assertSame(1, Project::count());
    }

    public function test_admin_can_delete_lead_and_activities_cascade(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead();
        $lead->activities()->create([
            'user_id' => $admin->id,
            'activity_type' => 'note',
            'title' => 'Lead created',
            'completed_at' => now(),
        ]);

        $this->actingAs($admin)
            ->delete("/admin/leads/{$lead->id}")
            ->assertRedirect(route('admin.leads.index'));

        $this->assertDatabaseMissing('leads', ['id' => $lead->id]);
        $this->assertDatabaseMissing('lead_activities', ['lead_id' => $lead->id]);
    }

    public function test_crew_cannot_delete_lead(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $lead = $this->makeLead();

        $this->actingAs($crew)->delete("/admin/leads/{$lead->id}")->assertForbidden();
        $this->assertDatabaseHas('leads', ['id' => $lead->id]);
    }

    public function test_moving_to_lost_stores_the_reason(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead(['status' => Lead::STATUS_PROPOSAL_SENT]);

        $this->actingAs($admin)
            ->patch("/admin/leads/{$lead->id}", [
                'status' => Lead::STATUS_LOST,
                'lost_reason' => 'Went with competitor.',
            ])
            ->assertRedirect();

        $lead->refresh();
        $this->assertSame(Lead::STATUS_LOST, $lead->status);
        $this->assertSame('Went with competitor.', $lead->lost_reason);
        $this->assertNotNull($lead->lost_at);
    }

    public function test_show_page_returns_lead_with_activities(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead();
        $lead->activities()->create([
            'user_id' => $admin->id,
            'activity_type' => 'note',
            'title' => 'Lead created',
            'completed_at' => now(),
        ]);

        $this->actingAs($admin)
            ->get("/admin/leads/{$lead->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('admin/leads/show')
                ->where('lead.id', $lead->id)
                ->has('activities', 1)
                ->where('activities.0.created_by.name', $admin->name));
    }

    public function test_pipeline_keeps_each_funnel_on_its_own_board(): void
    {
        $admin = User::factory()->admin()->create();
        $this->makeLead(['email' => 'sales@example.com']);
        $cornerstone = $this->makeLead([
            'email' => 'spec@example.com',
            'funnel' => Lead::FUNNEL_CORNERSTONE,
            'status' => Lead::STATUS_QUALIFIED,
        ]);

        $this->actingAs($admin)
            ->get('/admin/leads')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('funnel', Lead::FUNNEL_GENERAL)
                ->has('leads', 1)
                ->where('leads.0.email', 'sales@example.com'));

        $this->actingAs($admin)
            ->get('/admin/leads?funnel=cornerstone')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('funnel', Lead::FUNNEL_CORNERSTONE)
                ->has('leads', 1)
                ->where('leads.0.id', $cornerstone->id)
                ->where('leads.0.status', Lead::STATUS_QUALIFIED));

        $this->actingAs($admin)
            ->get('/admin/leads/analytics?funnel=cornerstone')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('admin/leads/analytics')
                ->where('funnel', Lead::FUNNEL_CORNERSTONE)
                ->has('leads', 1));
    }

    public function test_unknown_funnel_returns_to_the_sales_board(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->get('/admin/leads?funnel=nope')
            ->assertRedirect('/admin/leads');
    }

    public function test_moving_a_lead_changes_funnel_and_keeps_its_stage(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead(['status' => Lead::STATUS_PROPOSAL_SENT]);

        $this->actingAs($admin)
            ->patch("/admin/leads/{$lead->id}", ['funnel' => Lead::FUNNEL_CORNERSTONE])
            ->assertRedirect()
            ->assertSessionHas('success', 'Lead moved to Cornerstone / spec homes.');

        $lead->refresh();
        $this->assertSame(Lead::FUNNEL_CORNERSTONE, $lead->funnel);
        $this->assertSame(Lead::STATUS_PROPOSAL_SENT, $lead->status);
        $this->assertNull($lead->won_at);

        $activity = $lead->activities()->first();
        $this->assertNotNull($activity);
        $this->assertSame('Moved to Cornerstone / spec homes', $activity->title);

        $this->actingAs($admin)
            ->get('/admin/leads')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('leads', 0));
    }

    public function test_lead_created_on_the_cornerstone_board_lands_there(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->post('/admin/leads', [
            'first_name' => 'Spec',
            'last_name' => 'Home',
            'email' => 'spec-home@example.com',
            'phone' => '(307) 555-0199',
            'funnel' => Lead::FUNNEL_CORNERSTONE,
            'status' => Lead::STATUS_CONTACTED,
        ])->assertRedirect();

        $lead = Lead::firstWhere('email', 'spec-home@example.com');
        $this->assertNotNull($lead);
        $this->assertSame(Lead::FUNNEL_CORNERSTONE, $lead->funnel);
        $this->assertSame(Lead::STATUS_CONTACTED, $lead->status);
    }

    public function test_website_intake_stays_on_the_sales_board(): void
    {
        Notification::fake();

        $user = User::factory()->admin()->create();
        $token = $user->createToken('website', ['leads:create'])->plainTextToken;

        $this->withToken($token)
            ->postJson('/api/leads', [
                'firstName' => 'Website',
                'lastName' => 'Visitor',
                'email' => 'visitor@example.com',
                'phone' => '(307) 555-0108',
                'buildLocation' => 'Cody',
                'projectDetails' => 'Custom home',
                'createdAt' => now()->toISOString(),
            ])
            ->assertCreated()
            ->assertJson(['success' => true]);

        $lead = Lead::firstWhere('email', 'visitor@example.com');
        $this->assertNotNull($lead);
        $this->assertSame('website', $lead->source);
        $this->assertSame(Lead::FUNNEL_GENERAL, $lead->funnel);
    }

    public function test_custom_columns_can_be_added_reordered_renamed_and_archived(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $lead = $this->makeLead();
        $intake = $lead->stage;

        $this->post('/admin/lead-stages', [
            'funnel' => Lead::FUNNEL_GENERAL,
            'label' => 'Contract signed',
            'category' => 'won',
            'color' => '#22c55e',
        ])->assertSessionHasNoErrors();
        $stage = LeadStage::where('label', 'Contract signed')->firstOrFail();
        $this->assertSame('#22c55e', $stage->color);
        $this->patch("/admin/lead-stages/{$stage->id}", ['color' => '#14b8a6'])->assertSessionHasNoErrors();
        $this->assertSame('#14b8a6', $stage->fresh()->color);
        $ids = LeadStage::active()->where('funnel', Lead::FUNNEL_GENERAL)->pluck('id')->reverse()->values()->all();

        $this->patch('/admin/lead-stages/order', [
            'funnel' => Lead::FUNNEL_GENERAL,
            'stage_ids' => $ids,
        ])->assertSessionHasNoErrors();
        $this->assertSame(0, $stage->fresh()->position);

        $this->patch("/admin/leads/{$lead->id}", ['lead_stage_id' => $stage->id])->assertSessionHasNoErrors();
        $this->patch("/admin/lead-stages/{$stage->id}", ['label' => 'Signed'])->assertSessionHasNoErrors();
        $this->assertSame('Signed', $lead->fresh()->stage->label);
        $this->assertSame(Lead::STATUS_WON, $lead->fresh()->status);
        $this->assertNotNull($lead->fresh()->won_at);

        $this->delete("/admin/lead-stages/{$stage->id}")->assertSessionHasErrors('replacement_id');
        $this->delete("/admin/lead-stages/{$stage->id}", ['replacement_id' => $intake->id])->assertSessionHasNoErrors();
        $this->assertNotNull($stage->fresh()->archived_at);
        $this->assertSame($intake->id, $lead->fresh()->lead_stage_id);
        $this->assertNull($lead->fresh()->won_at);

        $this->get('/admin/leads')->assertInertia(fn ($page) => $page
            ->where('archivedStages.0.id', $stage->id));
        $restoreUrl = "/admin/lead-stages/{$stage->id}/restore";
        $this->post($restoreUrl)->assertSessionHasNoErrors();
        $restored = $stage->fresh();
        $this->assertNull($restored->archived_at);
        $this->assertSame('Signed', $restored->label);
        $this->assertSame('#14b8a6', $restored->color);
        $this->assertSame(Lead::STATUS_WON, $restored->reporting_status);
        $this->assertSame($stage->id, LeadStage::active()->where('funnel', Lead::FUNNEL_GENERAL)->get()->last()->id);
        $this->assertSame($intake->id, $lead->fresh()->lead_stage_id);
        $this->post($restoreUrl)->assertSessionHasNoErrors();
        $this->assertSame($restored->position, $stage->fresh()->position);
    }

    public function test_column_creation_requires_a_valid_color(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $data = ['funnel' => Lead::FUNNEL_GENERAL, 'label' => 'Follow up', 'category' => 'open'];

        $this->post('/admin/lead-stages', $data)->assertSessionHasErrors('color');
        $this->post('/admin/lead-stages', [...$data, 'color' => '#bad'])->assertSessionHasErrors('color');
    }

    public function test_archiving_intake_routes_new_leads_to_the_replacement(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $intake = LeadStage::matching(Lead::FUNNEL_GENERAL, Lead::STATUS_NEW);

        $this->post('/admin/lead-stages', [
            'funnel' => Lead::FUNNEL_GENERAL,
            'label' => 'Incoming',
            'category' => 'open',
            'color' => '#3b82f6',
        ])->assertSessionHasNoErrors();
        $stage = LeadStage::where('label', 'Incoming')->firstOrFail();

        $this->delete("/admin/lead-stages/{$intake->id}", ['replacement_id' => $stage->id])->assertSessionHasNoErrors();

        $this->assertTrue($stage->fresh()->is_intake);
        $this->assertSame($stage->id, $this->makeLead()->lead_stage_id);

        $this->post("/admin/lead-stages/{$intake->id}/restore")->assertSessionHasNoErrors();
        $this->assertFalse($intake->fresh()->is_intake);
        $this->assertSame($stage->id, $this->makeLead()->lead_stage_id);
    }

    public function test_a_custom_column_requires_an_active_destination_when_moving_to_another_funnel(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $lead = $this->makeLead();
        $this->post('/admin/lead-stages', [
            'funnel' => Lead::FUNNEL_GENERAL,
            'label' => 'Waiting on homeowner',
            'category' => 'open',
            'color' => '#3b82f6',
        ])->assertSessionHasNoErrors();
        $stage = LeadStage::where('label', 'Waiting on homeowner')->firstOrFail();
        $destination = LeadStage::matching(Lead::FUNNEL_CORNERSTONE, Lead::STATUS_NEW);

        $this->patch("/admin/leads/{$lead->id}", ['lead_stage_id' => $stage->id])->assertSessionHasNoErrors();
        $this->patch("/admin/leads/{$lead->id}", ['funnel' => Lead::FUNNEL_CORNERSTONE])->assertSessionHasErrors('lead_stage_id');
        $this->patch("/admin/leads/{$lead->id}", ['lead_stage_id' => $destination->id])->assertSessionHasErrors('lead_stage_id');
        $this->patch("/admin/leads/{$lead->id}", [
            'funnel' => Lead::FUNNEL_CORNERSTONE,
            'lead_stage_id' => $destination->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame($destination->id, $lead->fresh()->lead_stage_id);
        $this->assertSame(Lead::FUNNEL_CORNERSTONE, $lead->fresh()->funnel);
    }

    public function test_qualified_and_proposal_sent_columns_track_turns(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $lead = $this->makeLead();

        foreach (Lead::FUNNELS as $funnel) {
            $tracked = LeadStage::active()->where('funnel', $funnel)->where('tracks_turns', true)->pluck('legacy_key')->sort()->values()->all();
            $this->assertSame([Lead::STATUS_PROPOSAL_SENT, Lead::STATUS_QUALIFIED], $tracked);
        }

        $this->assertSame(Lead::TURN_OURS, $lead->turn);
        $this->assertSame(Lead::TURN_OURS, $lead->fresh()->turn);
        $this->get('/admin/leads')->assertInertia(fn ($page) => $page
            ->where('leads.0.turn', Lead::TURN_OURS)
            ->where('leads.0.last_contacted_at', null)
            ->has('funnelStages.general.0.tracks_turns'));
    }

    public function test_column_turn_tracking_can_be_switched_off_and_on(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $stage = LeadStage::matching(Lead::FUNNEL_GENERAL, Lead::STATUS_QUALIFIED);

        $this->patch("/admin/lead-stages/{$stage->id}", ['tracks_turns' => false])->assertSessionHasNoErrors();
        $this->assertFalse($stage->fresh()->tracks_turns);
        $this->assertSame('Qualified', $stage->fresh()->label);

        $this->patch("/admin/lead-stages/{$stage->id}", ['tracks_turns' => true])->assertSessionHasNoErrors();
        $this->assertTrue($stage->fresh()->tracks_turns);

        $this->patch("/admin/lead-stages/{$stage->id}", [])->assertSessionHasErrors(['label', 'color']);
    }

    public function test_turn_change_is_logged_and_handing_it_over_counts_as_contact(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $lead = $this->makeLead(['status' => Lead::STATUS_QUALIFIED]);
        $stageId = $lead->lead_stage_id;

        $this->patch("/admin/leads/{$lead->id}", ['turn' => Lead::TURN_THEIRS])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Marked as their turn.');
        $lead->refresh();
        $this->assertSame(Lead::TURN_THEIRS, $lead->turn);
        $this->assertSame($stageId, $lead->lead_stage_id);
        $this->assertNotNull($lead->last_contacted_at);
        $this->assertSame('Marked as their turn', $lead->activities()->first()->title);
        $contactedAt = $lead->last_contacted_at;

        $this->travel(3)->days();
        $this->patch("/admin/leads/{$lead->id}", ['turn' => Lead::TURN_GHOSTED])->assertSessionHasNoErrors();
        $this->assertSame(Lead::TURN_GHOSTED, $lead->fresh()->turn);
        $this->assertTrue($contactedAt->equalTo($lead->fresh()->last_contacted_at));

        $this->patch("/admin/leads/{$lead->id}", ['turn' => Lead::TURN_OURS])->assertSessionHasNoErrors();
        $this->assertTrue($lead->fresh()->last_contacted_at->greaterThan($contactedAt));

        $this->patch("/admin/leads/{$lead->id}", ['turn' => 'maybe'])->assertSessionHasErrors('turn');
    }

    public function test_logged_contact_activity_updates_last_contacted_at(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = $this->makeLead();
        $log = fn (array $data) => $this->actingAs($admin)
            ->post("/admin/leads/{$lead->id}/activities", ['title' => 'Touch point', ...$data])
            ->assertSessionHasNoErrors();

        $log(['activity_type' => 'note']);
        $log(['activity_type' => 'call', 'scheduled_at' => now()->addDay()->toISOString()]);
        $this->assertNull($lead->fresh()->last_contacted_at);

        $completed = now()->subHour()->startOfSecond();
        $log(['activity_type' => 'email', 'completed_at' => $completed->toISOString()]);
        $this->assertTrue($completed->equalTo($lead->fresh()->last_contacted_at));

        $log(['activity_type' => 'sms', 'completed_at' => now()->subWeek()->toISOString()]);
        $this->assertTrue($completed->equalTo($lead->fresh()->last_contacted_at));
    }

    public function test_lead_can_be_assigned_and_unassigned_from_the_board(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $rep = User::factory()->create(['name' => 'Dana Rep']);
        $lead = $this->makeLead();
        $stageId = $lead->lead_stage_id;

        $this->patch("/admin/leads/{$lead->id}", ['assigned_to_user_id' => $rep->id])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Assigned to Dana Rep.');
        $this->assertSame($rep->id, $lead->fresh()->assigned_to_user_id);
        $this->assertSame($stageId, $lead->fresh()->lead_stage_id);
        $this->assertSame('Assigned to Dana Rep', $lead->activities()->first()->title);

        $this->patch("/admin/leads/{$lead->id}", ['assigned_to_user_id' => null])
            ->assertSessionHas('success', 'Unassigned.');
        $this->assertNull($lead->fresh()->assigned_to_user_id);

        $this->patch("/admin/leads/{$lead->id}", ['assigned_to_user_id' => 999999])->assertSessionHasErrors('assigned_to_user_id');
        $this->assertSame(2, $lead->activities()->count());
    }
}
