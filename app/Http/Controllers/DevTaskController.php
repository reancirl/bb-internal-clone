<?php

namespace App\Http\Controllers;

use App\Models\DevBoardColumn;
use App\Models\DevTask;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class DevTaskController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/dev-board/index', [
            'tasks' => DevTask::with('createdBy:id,name')
                ->orderByRaw("case priority when 'high' then 0 when 'medium' then 1 else 2 end")
                ->orderBy('created_at')
                ->orderBy('id')
                ->get(),
            'users' => User::orderBy('name')->get(['id', 'name']),
            'columns' => DevBoardColumn::ordered()->get(['id', 'label', 'color', 'marks_done']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate($this->rules());
        $column = isset($data['dev_board_column_id'])
            ? DevBoardColumn::findOrFail($data['dev_board_column_id'])
            : DevBoardColumn::ordered()->firstOrFail();

        $task = new DevTask([
            ...$data,
            'priority' => $data['priority'] ?? 'medium',
            'created_by_user_id' => $request->user()->id,
        ]);
        $task->moveTo($column);
        $task->save();

        return back()->with('success', 'Task added.');
    }

    public function update(Request $request, DevTask $devTask): RedirectResponse
    {
        $data = $request->validate($this->rules(partial: true));
        $columnId = $data['dev_board_column_id'] ?? null;
        unset($data['dev_board_column_id']);

        $devTask->fill($data);
        if ($columnId !== null) {
            $devTask->moveTo(DevBoardColumn::findOrFail($columnId));
        }
        $devTask->save();

        $message = $devTask->wasChanged('dev_board_column_id') && count($data) === 0
            ? 'Moved to '.$devTask->column->label.'.'
            : 'Task updated.';

        return back()->with('success', $message);
    }

    public function destroy(DevTask $devTask): RedirectResponse
    {
        $devTask->delete();

        return back()->with('success', 'Task deleted.');
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private function rules(bool $partial = false): array
    {
        $required = $partial ? ['sometimes', 'required'] : ['required'];
        $optional = $partial ? ['sometimes', 'nullable'] : ['nullable'];

        return [
            'title' => [...$required, 'string', 'max:255'],
            'description' => [...$optional, 'string', 'max:10000'],
            'dev_board_column_id' => [...($partial ? ['sometimes', 'required'] : ['nullable']), 'integer', 'exists:dev_board_columns,id'],
            'priority' => [...($partial ? ['sometimes'] : ['nullable']), Rule::in(DevTask::PRIORITIES)],
            'assigned_to_user_id' => [...$optional, 'integer', 'exists:users,id'],
            'due_date' => [...$optional, 'date_format:Y-m-d'],
        ];
    }
}
