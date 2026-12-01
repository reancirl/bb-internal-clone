import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { type LeadFunnel, type LeadStage } from '@/types/crm';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { router } from '@inertiajs/react';
import { Check, GripVertical } from 'lucide-react';
import { useState } from 'react';

export type ColumnAction =
    | { mode: 'manage' | 'add' }
    | {
          mode: 'rename' | 'color' | 'archive';
          stage: LeadStage;
      };

const columnColors = [
    { label: 'Stone', value: '#8b8177' },
    { label: 'Clay', value: '#a95b49' },
    { label: 'Copper', value: '#b16d44' },
    { label: 'Ochre', value: '#a98445' },
    { label: 'Olive', value: '#788252' },
    { label: 'Sage', value: '#748674' },
    { label: 'Denim', value: '#627985' },
    { label: 'Plum', value: '#856a7b' },
    { label: 'Rose', value: '#a67476' },
    { label: 'Sand', value: '#c3ad8b' },
    { label: 'Brick', value: '#91463f' },
    { label: 'Peach', value: '#cb9276' },
    { label: 'Mustard', value: '#c2a24d' },
    { label: 'Moss', value: '#5f784d' },
    { label: 'Muted Teal', value: '#478681' },
    { label: 'Steel Blue', value: '#5579a3' },
    { label: 'Lavender', value: '#9383ab' },
    { label: 'Berry', value: '#995c76' },
];

const previousColorNames: Record<string, string> = {
    '#64748b': 'Slate',
    '#ef4444': 'Red',
    '#f97316': 'Orange',
    '#d97706': 'Amber',
    '#22c55e': 'Green',
    '#14b8a6': 'Teal',
    '#3b82f6': 'Blue',
    '#a855f7': 'Purple',
    '#ec4899': 'Pink',
};

export function StageSettings({
    action,
    funnel,
    stages,
    archivedStages,
    hasLeads,
    onClose,
}: {
    action: ColumnAction;
    funnel: LeadFunnel;
    stages: LeadStage[];
    archivedStages: LeadStage[];
    hasLeads: boolean;
    onClose: () => void;
}) {
    const { mode } = action;
    const stage = 'stage' in action ? action.stage : null;
    const [label, setLabel] = useState(stage?.label ?? '');
    const savedColor = stage?.color?.toLowerCase();
    const [color, setColor] = useState(savedColor ?? '');
    const [category, setCategory] = useState('open');
    const [replacement, setReplacement] = useState('');
    const [showArchived, setShowArchived] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
    const path = '/admin/lead-stages';
    const alternatives = stages.filter((item) => item.id !== stage?.id && (!stage?.is_intake || item.reporting_status === 'new'));
    const needsReplacement = Boolean(stage?.is_intake || hasLeads);
    const canSave = !busy && (mode === 'color' ? Boolean(color) : Boolean(label.trim()) && (mode !== 'add' || Boolean(color)));
    const colors =
        savedColor && !columnColors.some((item) => item.value === savedColor)
            ? [...columnColors, { label: previousColorNames[savedColor] ?? 'Custom color', value: savedColor }]
            : columnColors;

    function options(onSuccess?: () => void) {
        setError('');
        setBusy(true);
        return {
            preserveScroll: true,
            onSuccess,
            onFinish: () => setBusy(false),
            onError: (errors: Record<string, string>) => setError(Object.values(errors)[0] ?? 'Could not save columns.'),
        };
    }

    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !busy) onClose();
            }}
        >
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {
                            {
                                manage: 'Manage columns',
                                add: 'Add column',
                                rename: 'Rename column',
                                color: 'Change column color',
                                archive: 'Archive column',
                            }[mode]
                        }
                    </DialogTitle>
                    <DialogDescription>
                        {mode === 'manage'
                            ? showArchived
                                ? 'Restored columns return empty at the end of this funnel. Leads stay where they were moved.'
                                : 'Drag the handles or use the keyboard to reorder columns.'
                            : mode === 'archive'
                              ? stage?.is_intake
                                  ? 'Choose an Open column to receive new leads.'
                                  : needsReplacement
                                    ? 'Choose where to move the leads in this column.'
                                    : 'Hide this empty column from the board.'
                              : mode === 'add'
                                ? 'Name the column and choose a color.'
                                : stage?.label}
                    </DialogDescription>
                </DialogHeader>

                {mode === 'manage' && (
                    <>
                        <Button
                            variant="outline"
                            disabled={busy}
                            onClick={() => {
                                setShowArchived(!showArchived);
                                setError('');
                            }}
                        >
                            {showArchived ? 'Active columns' : 'Archived columns (' + archivedStages.length + ')'}
                        </Button>
                        {showArchived ? (
                            archivedStages.length ? (
                                <ul className="space-y-2">
                                    {archivedStages.map((item) => (
                                        <li key={item.id} className="flex items-center gap-3 rounded-md border p-2">
                                            {item.color && <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />}
                                            <span className="min-w-0 flex-1 text-sm break-words">{item.label}</span>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                disabled={busy}
                                                onClick={() => router.post(path + '/' + item.id + '/restore', {}, options())}
                                            >
                                                Restore
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-muted-foreground text-sm">No archived columns in this funnel.</p>
                            )
                        ) : (
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={({ active, over }) => {
                                    if (!over || active.id === over.id || busy) return;
                                    const ids = stages.map((item) => item.id);
                                    router.patch(
                                        path + '/order',
                                        {
                                            funnel,
                                            stage_ids: arrayMove(ids, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id))),
                                        },
                                        options(),
                                    );
                                }}
                            >
                                <SortableContext items={stages.map((item) => item.id)} strategy={verticalListSortingStrategy}>
                                    <ul className="space-y-2">
                                        {stages.map((item) => (
                                            <StageRow key={item.id} stage={item} busy={busy} />
                                        ))}
                                    </ul>
                                </SortableContext>
                            </DndContext>
                        )}
                    </>
                )}

                {(mode === 'add' || mode === 'rename' || mode === 'color') && (
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            if (!canSave) return;
                            if (mode === 'add') {
                                router.post(path, { funnel, label, category, color }, options(onClose));
                            } else {
                                router.patch(path + '/' + stage?.id, mode === 'rename' ? { label } : { color }, options(onClose));
                            }
                        }}
                    >
                        {mode !== 'color' && (
                            <div className="space-y-2">
                                <Label htmlFor="column-label">Column name</Label>
                                <Input id="column-label" required maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} />
                            </div>
                        )}
                        {mode !== 'rename' && (
                            <fieldset className="space-y-2">
                                <legend className="text-sm font-medium">Column color</legend>
                                <div className="grid grid-cols-3 gap-2">
                                    {colors.map((item) => (
                                        <label
                                            key={item.value}
                                            className={cn(
                                                'focus-within:ring-ring flex cursor-pointer items-center gap-2 rounded-md border px-2 py-2 text-sm focus-within:ring-2',
                                                color === item.value && 'border-primary bg-accent',
                                            )}
                                        >
                                            <input
                                                type="radio"
                                                name="column-color"
                                                className="sr-only"
                                                value={item.value}
                                                checked={color === item.value}
                                                onChange={() => setColor(item.value)}
                                                required
                                            />
                                            <span
                                                className="grid size-4 shrink-0 place-items-center rounded-full"
                                                style={{ backgroundColor: item.value }}
                                            >
                                                {color === item.value && (
                                                    <Check aria-hidden="true" className="size-3 rounded-full bg-black/70 text-white" />
                                                )}
                                            </span>
                                            {item.label}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        )}
                        {mode === 'add' && (
                            <div className="space-y-2">
                                <Label htmlFor="column-category">Reporting category</Label>
                                <Select value={category} onValueChange={setCategory}>
                                    <SelectTrigger id="column-category">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="open">Open</SelectItem>
                                        <SelectItem value="won">Won</SelectItem>
                                        <SelectItem value="lost">Lost</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}
                        <DialogFooter>
                            <Button disabled={!canSave} type="submit">
                                {mode === 'add' ? 'Add column' : 'Save'}
                            </Button>
                        </DialogFooter>
                    </form>
                )}

                {mode === 'archive' && stage && (
                    <>
                        {needsReplacement && (
                            <div className="space-y-2">
                                <Label htmlFor="replacement-column">Destination column</Label>
                                <Select value={replacement} onValueChange={setReplacement} disabled={!alternatives.length}>
                                    <SelectTrigger id="replacement-column">
                                        <SelectValue placeholder="Choose a column" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {alternatives.map((item) => (
                                            <SelectItem key={item.id} value={String(item.id)}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {!alternatives.length && (
                                    <p className="text-muted-foreground text-sm">Add an Open column before archiving the intake column.</p>
                                )}
                            </div>
                        )}
                        <DialogFooter>
                            <Button variant="outline" disabled={busy} onClick={onClose}>
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                disabled={busy || (needsReplacement && !replacement)}
                                onClick={() => {
                                    router.delete(path + '/' + stage.id, {
                                        ...options(onClose),
                                        data: { replacement_id: replacement ? Number(replacement) : null },
                                    });
                                }}
                            >
                                Archive column
                            </Button>
                        </DialogFooter>
                    </>
                )}

                {error && (
                    <p role="alert" className="text-destructive text-sm">
                        {error}
                    </p>
                )}
            </DialogContent>
        </Dialog>
    );
}

function StageRow({ stage, busy }: { stage: LeadStage; busy: boolean }) {
    const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: stage.id, disabled: busy });
    return (
        <li
            ref={setNodeRef}
            style={{ transform: CSS.Translate.toString(transform), transition }}
            className="bg-background flex items-center gap-2 rounded-md border p-2"
        >
            <Button variant="ghost" size="icon" className="shrink-0 touch-none" {...attributes} {...listeners} aria-label={'Reorder ' + stage.label}>
                <GripVertical className="h-4 w-4" />
            </Button>
            <span className="text-sm break-words">
                {stage.label}
                {stage.is_intake && <small className="text-muted-foreground block">Intake</small>}
            </span>
        </li>
    );
}
