import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COLUMN_COLORS } from '@/lib/column-colors';
import { cn } from '@/lib/utils';
import { type DevColumn } from '@/types/dev-board';
import { useForm } from '@inertiajs/react';
import { Check } from 'lucide-react';
import { type FormEvent } from 'react';

export type ColumnDialogState =
    | { mode: 'add'; afterId: number | null }
    | { mode: 'rename'; column: DevColumn }
    | { mode: 'color'; column: DevColumn };

const START = 'start';

const titles = { add: 'Add column', rename: 'Rename column', color: 'Change column color' };

/** Adds a column at a chosen place, renames one, or recolors one. Closes once the server accepts it. */
export function ColumnDialog({ state, columns, onClose }: { state: ColumnDialogState; columns: DevColumn[]; onClose: () => void }) {
    const column = state.mode === 'add' ? null : state.column;
    const savedColor = column?.color?.toLowerCase() ?? null;
    const form = useForm({
        label: column?.label ?? '',
        color: savedColor ?? COLUMN_COLORS[0].value,
        after: state.mode === 'add' && state.afterId !== null ? String(state.afterId) : START,
    });

    // Send only what this dialog changes.
    form.transform((data) => {
        if (state.mode === 'add') return { label: data.label, color: data.color, after_id: data.after === START ? null : Number(data.after) };
        if (state.mode === 'rename') return { label: data.label };
        return { color: data.color };
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        if (column) {
            form.patch(route('admin.dev-board-columns.update', column.id), options);
        } else {
            form.post(route('admin.dev-board-columns.store'), options);
        }
    };

    // Keep a color saved before the palette existed selectable instead of silently swapping it.
    const colors =
        savedColor && !COLUMN_COLORS.some((item) => item.value === savedColor)
            ? [...COLUMN_COLORS, { label: 'Current color', value: savedColor }]
            : COLUMN_COLORS;

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>{titles[state.mode]}</DialogTitle>
                        <DialogDescription>
                            {state.mode === 'add' && 'Add a stage to the dev board, such as Code Review or Blocked.'}
                            {state.mode === 'rename' && `Rename "${column?.label}".`}
                            {state.mode === 'color' && `Pick a color for "${column?.label}".`}
                        </DialogDescription>
                    </DialogHeader>

                    {state.mode !== 'color' && (
                        <div className="space-y-2">
                            <Label htmlFor="column-label">Name</Label>
                            <Input
                                id="column-label"
                                value={form.data.label}
                                maxLength={80}
                                onChange={(event) => form.setData('label', event.target.value)}
                                placeholder="e.g. Code Review"
                                autoFocus
                                required
                            />
                            <InputError message={form.errors.label} />
                        </div>
                    )}

                    {state.mode === 'add' && (
                        <div className="space-y-2">
                            <Label htmlFor="column-after">Position</Label>
                            <Select value={form.data.after} onValueChange={(value) => form.setData('after', value)}>
                                <SelectTrigger id="column-after">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={START}>At the start</SelectItem>
                                    {columns.map((item) => (
                                        <SelectItem key={item.id} value={String(item.id)}>
                                            After {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {/* The server names this field after_id, not the form's own key. */}
                            <InputError message={(form.errors as Record<string, string | undefined>).after_id} />
                        </div>
                    )}

                    {state.mode !== 'rename' && (
                        <fieldset className="space-y-2">
                            <legend className="text-sm font-medium">Column color</legend>
                            <div className="grid grid-cols-3 gap-2">
                                {colors.map((item) => (
                                    <label
                                        key={item.value}
                                        className={cn(
                                            'focus-within:ring-ring flex cursor-pointer items-center gap-2 rounded-md border px-2 py-2 text-sm focus-within:ring-2',
                                            form.data.color === item.value && 'border-primary bg-accent',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="column-color"
                                            className="sr-only"
                                            value={item.value}
                                            checked={form.data.color === item.value}
                                            onChange={() => form.setData('color', item.value)}
                                        />
                                        <span
                                            className="grid size-4 shrink-0 place-items-center rounded-full"
                                            style={{ backgroundColor: item.value }}
                                        >
                                            {form.data.color === item.value && (
                                                <Check aria-hidden="true" className="size-3 rounded-full bg-black/70 text-white" />
                                            )}
                                        </span>
                                        {item.label}
                                    </label>
                                ))}
                            </div>
                            <InputError message={form.errors.color} />
                        </fieldset>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {state.mode === 'add' ? 'Add column' : 'Save'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
