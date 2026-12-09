<?php

namespace Tests\Feature;

use App\Models\DevBoardColumn;
use App\Models\DevTask;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DevBoardTest extends TestCase
{
    use RefreshDatabase;

    private function column(string $label): DevBoardColumn
    {
        return DevBoardColumn::where('label', $label)->firstOrFail();
    }

    private function makeTask(array $attributes = [], string $column = 'To Do'): DevTask
    {
        $task = new DevTask(['title' => 'Task', ...$attributes]);
        $task->moveTo($this->column($column));
        $task->save();

        return $task;
    }

    /** @return list<string> */
    private function labels(): array
    {
        return DevBoardColumn::ordered()->pluck('label')->all();
    }

    public function test_admin_sees_the_default_columns_and_tasks(): void
    {
        $admin = User::factory()->admin()->create();
        $this->makeTask(['title' => 'Fix login redirect', 'created_by_user_id' => $admin->id]);

        $this->actingAs($admin)->get('/admin/dev-board')->assertInertia(fn ($page) => $page
            ->component('admin/dev-board/index')
            ->where('columns.0.label', 'To Do')
            ->where('columns.1.label', 'In Progress')
            ->where('columns.2.label', 'For Testing')
            ->where('columns.3.label', 'Done')
            ->where('columns.3.marks_done', true)
            ->where('tasks.0.title', 'Fix login redirect')
            ->where('tasks.0.dev_board_column_id', $this->column('To Do')->id)
            ->where('tasks.0.created_by.name', $admin->name));
    }

    public function test_crew_cannot_use_the_dev_board(): void
    {
        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $task = $this->makeTask();
        $column = $this->column('Done');

        $this->actingAs($crew)->get('/admin/dev-board')->assertForbidden();
        $this->actingAs($crew)->post('/admin/dev-tasks', ['title' => 'Nope'])->assertForbidden();
        $this->actingAs($crew)->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => $column->id])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/dev-tasks/{$task->id}")->assertForbidden();
        $this->actingAs($crew)->post('/admin/dev-board-columns', ['label' => 'Blocked'])->assertForbidden();
        $this->actingAs($crew)->patch("/admin/dev-board-columns/{$column->id}", ['label' => 'Shipped'])->assertForbidden();
        $this->actingAs($crew)->delete("/admin/dev-board-columns/{$column->id}")->assertForbidden();

        $this->assertSame(1, DevTask::count());
        $this->assertSame(['To Do', 'In Progress', 'For Testing', 'Done'], $this->labels());
    }

    public function test_admin_can_create_a_task(): void
    {
        $admin = User::factory()->admin()->create();
        $dev = User::factory()->create();

        $this->actingAs($admin)->post('/admin/dev-tasks', [
            'title' => 'Add dev board',
            'description' => 'Four columns.',
            'priority' => 'high',
            'assigned_to_user_id' => $dev->id,
            'due_date' => '2026-12-12',
            'dev_board_column_id' => $this->column('In Progress')->id,
        ])->assertSessionHasNoErrors()->assertSessionHas('success', 'Task added.');

        $task = DevTask::firstOrFail();
        $this->assertSame($this->column('In Progress')->id, $task->dev_board_column_id);
        $this->assertSame('high', $task->priority);
        $this->assertSame($dev->id, $task->assigned_to_user_id);
        $this->assertSame($admin->id, $task->created_by_user_id);
        $this->assertSame('2026-12-12', $task->due_date->format('Y-m-d'));
        $this->assertNull($task->completed_at);
    }

    public function test_blank_optional_fields_fall_back_to_defaults(): void
    {
        $this->actingAs(User::factory()->admin()->create())
            ->post('/admin/dev-tasks', ['title' => 'Quick task', 'priority' => '', 'dev_board_column_id' => '', 'due_date' => ''])
            ->assertSessionHasNoErrors();

        $task = DevTask::firstOrFail();
        $this->assertSame('medium', $task->priority);
        $this->assertSame($this->column('To Do')->id, $task->dev_board_column_id);
        $this->assertNull($task->due_date);
    }

    public function test_create_validates_input(): void
    {
        $this->actingAs(User::factory()->admin()->create())
            ->post('/admin/dev-tasks', ['title' => '', 'dev_board_column_id' => 999999, 'priority' => 'urgent', 'due_date' => 'soon', 'assigned_to_user_id' => 999999])
            ->assertSessionHasErrors(['title', 'dev_board_column_id', 'priority', 'due_date', 'assigned_to_user_id']);

        $this->assertSame(0, DevTask::count());
    }

    public function test_moving_through_columns_stamps_and_clears_completion(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $task = $this->makeTask(['title' => 'Ship it']);

        foreach (['In Progress', 'For Testing'] as $label) {
            $this->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => $this->column($label)->id])
                ->assertSessionHas('success', "Moved to {$label}.");
            $this->assertSame($this->column($label)->id, $task->fresh()->dev_board_column_id);
            $this->assertNull($task->fresh()->completed_at);
        }

        $this->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => $this->column('Done')->id])->assertSessionHasNoErrors();
        $this->assertNotNull($task->fresh()->completed_at);

        $this->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => $this->column('For Testing')->id])->assertSessionHasNoErrors();
        $this->assertNull($task->fresh()->completed_at);

        $this->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => 999999])->assertSessionHasErrors('dev_board_column_id');
    }

    public function test_editing_details_keeps_the_column(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $task = $this->makeTask(['title' => 'Old title'], 'For Testing');

        $this->patch("/admin/dev-tasks/{$task->id}", ['title' => 'New title', 'assigned_to_user_id' => null])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Task updated.');

        $this->assertSame('New title', $task->fresh()->title);
        $this->assertSame($this->column('For Testing')->id, $task->fresh()->dev_board_column_id);
        $this->patch("/admin/dev-tasks/{$task->id}", ['title' => ''])->assertSessionHasErrors('title');
    }

    public function test_admin_can_delete_a_task(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $task = $this->makeTask(['title' => 'Throwaway']);

        $this->delete("/admin/dev-tasks/{$task->id}")->assertSessionHas('success', 'Task deleted.');
        $this->assertSame(0, DevTask::count());
    }

    public function test_admin_can_add_a_column_after_another_or_at_the_start(): void
    {
        $this->actingAs(User::factory()->admin()->create());

        $this->post('/admin/dev-board-columns', ['label' => 'Code Review', 'after_id' => $this->column('In Progress')->id])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Column added.');
        $this->assertSame(['To Do', 'In Progress', 'Code Review', 'For Testing', 'Done'], $this->labels());
        $this->assertFalse($this->column('Code Review')->marks_done);

        $this->post('/admin/dev-board-columns', ['label' => 'Backlog'])->assertSessionHasNoErrors();
        $this->assertSame(['Backlog', 'To Do', 'In Progress', 'Code Review', 'For Testing', 'Done'], $this->labels());

        $this->post('/admin/dev-board-columns', ['label' => 'Released', 'after_id' => $this->column('Done')->id])->assertSessionHasNoErrors();
        $this->assertSame('Released', last($this->labels()));
        $this->assertSame(range(0, 6), DevBoardColumn::ordered()->pluck('position')->all());
    }

    public function test_new_column_validates_input(): void
    {
        $this->actingAs(User::factory()->admin()->create());

        $this->post('/admin/dev-board-columns', ['label' => '   '])->assertSessionHasErrors('label');
        $this->post('/admin/dev-board-columns', ['label' => str_repeat('x', 81)])->assertSessionHasErrors('label');
        $this->post('/admin/dev-board-columns', ['label' => 'Blocked', 'after_id' => 999999])->assertSessionHasErrors('after_id');
        $this->assertSame(4, DevBoardColumn::count());
    }

    public function test_tasks_can_move_into_a_new_column(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $this->post('/admin/dev-board-columns', ['label' => 'Blocked', 'after_id' => $this->column('In Progress')->id]);
        $task = $this->makeTask();

        $this->patch("/admin/dev-tasks/{$task->id}", ['dev_board_column_id' => $this->column('Blocked')->id])
            ->assertSessionHas('success', 'Moved to Blocked.');
        $this->assertNull($task->fresh()->completed_at);
    }

    public function test_admin_can_rename_a_column(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $done = $this->column('Done');

        $this->patch("/admin/dev-board-columns/{$done->id}", ['label' => 'Shipped'])->assertSessionHas('success', 'Column renamed.');
        $this->assertSame('Shipped', $done->fresh()->label);
        $this->assertTrue($done->fresh()->marks_done);
        $this->patch("/admin/dev-board-columns/{$done->id}", ['label' => ''])->assertSessionHasErrors('label');
    }

    public function test_admin_can_change_a_column_color(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $testing = $this->column('For Testing');
        $this->assertSame('#c2a24d', $testing->color);

        $this->patch("/admin/dev-board-columns/{$testing->id}", ['color' => '#478681'])
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success', 'Column color saved.');
        $this->assertSame('#478681', $testing->fresh()->color);
        $this->assertSame('For Testing', $testing->fresh()->label);

        $this->patch("/admin/dev-board-columns/{$testing->id}", ['color' => 'teal'])->assertSessionHasErrors('color');
        $this->patch("/admin/dev-board-columns/{$testing->id}", ['color' => '#47868'])->assertSessionHasErrors('color');
        $this->patch("/admin/dev-board-columns/{$testing->id}", [])->assertSessionHasErrors(['label', 'color']);
        $this->assertSame('#478681', $testing->fresh()->color);

        $this->post('/admin/dev-board-columns', ['label' => 'Blocked', 'color' => '#A95B49'])->assertSessionHasNoErrors();
        $this->assertSame('#a95b49', $this->column('Blocked')->color);
        $this->get('/admin/dev-board')->assertInertia(fn ($page) => $page->where('columns.0.color', '#a95b49'));
    }

    public function test_admin_can_reorder_columns(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $ids = DevBoardColumn::ordered()->pluck('id')->all();
        [$todo, $progress, $testing, $done] = $ids;

        $this->patch('/admin/dev-board-columns/order', ['column_ids' => [$progress, $todo, $done, $testing]])
            ->assertSessionHasNoErrors()
            ->assertSessionMissing('success');
        $this->assertSame(['In Progress', 'To Do', 'Done', 'For Testing'], $this->labels());

        // A stale page that misses, repeats, or invents a column is refused and changes nothing.
        foreach ([[$todo, $progress, $testing], [$todo, $todo, $testing, $done], [$todo, $progress, $testing, 999999]] as $stale) {
            $this->patch('/admin/dev-board-columns/order', ['column_ids' => $stale])->assertSessionHasErrors();
        }
        $this->assertSame(['In Progress', 'To Do', 'Done', 'For Testing'], $this->labels());

        $crew = User::factory()->create(['role' => User::ROLE_CREW]);
        $this->actingAs($crew)->patch('/admin/dev-board-columns/order', ['column_ids' => $ids])->assertForbidden();
    }

    public function test_only_an_empty_column_can_be_deleted_and_one_column_always_remains(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $task = $this->makeTask([], 'For Testing');
        $testing = $this->column('For Testing');

        $this->delete("/admin/dev-board-columns/{$testing->id}")->assertSessionHasErrors('column');
        $this->assertNotNull($testing->fresh());

        $task->delete();
        $this->delete("/admin/dev-board-columns/{$testing->id}")->assertSessionHas('success', 'Column deleted.');
        $this->assertSame(['To Do', 'In Progress', 'Done'], $this->labels());

        foreach (['To Do', 'In Progress'] as $label) {
            $this->delete("/admin/dev-board-columns/{$this->column($label)->id}")->assertSessionHasNoErrors();
        }
        $last = $this->column('Done');
        $this->delete("/admin/dev-board-columns/{$last->id}")->assertSessionHasErrors('column');
        $this->assertSame(['Done'], $this->labels());
    }
}
