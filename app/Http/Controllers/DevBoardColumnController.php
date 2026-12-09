<?php

namespace App\Http\Controllers;

use App\Models\DevBoardColumn;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DevBoardColumnController extends Controller
{
    /** A six-digit hex color such as #5579a3. */
    private const COLOR = 'regex:/^#[0-9a-fA-F]{6}$/D';

    /**
     * Adds a column right after `after_id`, or at the start of the board when it is empty.
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:80'],
            'color' => ['nullable', 'string', self::COLOR],
            'after_id' => ['nullable', 'integer', 'exists:dev_board_columns,id'],
        ]);

        DB::transaction(function () use ($data) {
            // Lock every column so two admins adding at once cannot take the same position.
            $columns = DevBoardColumn::ordered()->lockForUpdate()->get();
            $after = isset($data['after_id']) ? $columns->firstWhere('id', $data['after_id']) : null;
            $index = $after ? $columns->search(fn (DevBoardColumn $column) => $column->is($after)) + 1 : 0;

            // Renumber 0..n so the new column slots in without gaps or ties.
            $columns->splice($index, 0, [new DevBoardColumn([
                'label' => trim($data['label']),
                'color' => isset($data['color']) ? strtolower($data['color']) : null,
            ])]);
            foreach ($columns->values() as $position => $column) {
                $column->position = $position;
                $column->save();
            }
        });

        return back()->with('success', 'Column added.');
    }

    /** Renames a column, recolors it, or both. */
    public function update(Request $request, DevBoardColumn $column): RedirectResponse
    {
        $data = $request->validate([
            'label' => ['required_without:color', 'string', 'max:80'],
            'color' => ['required_without:label', 'string', self::COLOR],
        ]);

        if (isset($data['label'])) {
            $column->label = trim($data['label']);
        }
        if (isset($data['color'])) {
            $column->color = strtolower($data['color']);
        }
        $column->save();

        return back()->with('success', isset($data['label']) ? 'Column renamed.' : 'Column color saved.');
    }

    /**
     * Saves a new left-to-right order. The list must name every column exactly once, so a stale page
     * (a column added or deleted elsewhere) is refused instead of half-applied.
     */
    public function reorder(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'column_ids' => ['required', 'array', 'list'],
            'column_ids.*' => ['required', 'integer', 'distinct'],
        ]);

        DB::transaction(function () use ($data) {
            $columns = DevBoardColumn::ordered()->lockForUpdate()->get()->keyBy('id');
            $ids = array_map('intval', $data['column_ids']);

            if (count($ids) !== $columns->count() || array_diff($ids, $columns->keys()->all())) {
                throw ValidationException::withMessages(['column_ids' => 'The columns changed. Reload the board and try again.']);
            }

            foreach ($ids as $position => $id) {
                $columns[$id]->update(['position' => $position]);
            }
        });

        // No flash: the board shows "Columns reordered." itself the moment the column is dropped.
        return back();
    }

    /**
     * Deletes an empty column. Tasks must be moved out first, and the board keeps at least one column.
     */
    public function destroy(DevBoardColumn $column): RedirectResponse
    {
        DB::transaction(function () use ($column) {
            $columns = DevBoardColumn::ordered()->lockForUpdate()->get();

            if ($columns->count() <= 1) {
                throw ValidationException::withMessages(['column' => 'The board needs at least one column.']);
            }

            if ($column->tasks()->exists()) {
                throw ValidationException::withMessages(['column' => 'Move the tasks out of "'.$column->label.'" before deleting it.']);
            }

            $column->delete();
        });

        return back()->with('success', 'Column deleted.');
    }
}
