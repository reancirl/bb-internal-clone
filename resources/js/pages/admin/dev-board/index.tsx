import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { ColumnDialog, type ColumnDialogState } from '@/components/dev-board/column-dialog';
import { TaskCard } from '@/components/dev-board/task-card';
import { TaskFormModal } from '@/components/dev-board/task-form-modal';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { columnTint } from '@/lib/column-colors';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { type DevColumn, type DevTask, type DevUser } from '@/types/dev-board';
import {
    DndContext,
    DragOverlay,
    PointerSensor,
    pointerWithin,
    rectIntersection,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
    type CollisionDetection,
    type DragEndEvent,
    type DragStartEvent,
    type UniqueIdentifier,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { Head, router } from '@inertiajs/react';
import { GripVertical, MoreHorizontal, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Dev Board', href: '/admin/dev-board' },
];

// Tasks are dragged by their numeric id; columns by a "column-<id>" string, which is also their drop target.
const columnDndId = (column: DevColumn) => 'column-' + column.id;
const columnIdFrom = (id: UniqueIdentifier | undefined) => (typeof id === 'string' && id.startsWith('column-') ? Number(id.slice(7)) : null);
const isColumnDrag = (id: UniqueIdentifier) => columnIdFrom(id) !== null;

// Tasks and columns drag the same way: the column under the pointer (header included) is the target,
// falling back to overlap when the pointer is between columns.
const boardCollision: CollisionDetection = (args) => {
    const hits = pointerWithin(args);
    return hits.length > 0 ? hits : rectIntersection(args);
};

interface DevBoardProps {
    tasks: DevTask[];
    users: DevUser[];
    columns: DevColumn[];
}

// The open panel: a task id (null for a new task). The task itself is read from the latest props, so images
// and comments added while the panel is open show at once.
type FormState = { taskId: number | null; columnId: number };

export default function DevBoard({ tasks: serverTasks, users, columns: serverColumns }: DevBoardProps) {
    // Local copies so a drop shows at once; replaced whenever the server sends fresh props.
    const [tasks, setTasks] = useState<DevTask[]>(serverTasks);
    useEffect(() => setTasks(serverTasks), [serverTasks]);
    const [columns, setColumns] = useState<DevColumn[]>(serverColumns);
    useEffect(() => setColumns(serverColumns), [serverColumns]);

    const [confirm, confirmDialog] = useConfirm();
    const [search, setSearch] = useState('');
    const [assigneeFilter, setAssigneeFilter] = useState('all');
    const [activeTaskId, setActiveTaskId] = useState<number | null>(null);
    const [activeColumnId, setActiveColumnId] = useState<number | null>(null);
    // What the last drag moved. Kept after the drop (unlike activeColumnId), because DragOverlay reads
    // its dropAnimation on the render after the drop.
    const [lastDragKind, setLastDragKind] = useState<'task' | 'column'>('task');
    const [overColumnId, setOverColumnId] = useState<number | null>(null);
    const [reordering, setReordering] = useState(false);
    const [formState, setFormState] = useState<FormState | null>(null);
    const [columnDialog, setColumnDialog] = useState<ColumnDialogState | null>(null);

    // 8px of movement before a drag starts, so a plain click still opens the card.
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const query = search.trim().toLowerCase();
    const visible = tasks.filter((task) => {
        if (assigneeFilter === 'unassigned' && task.assigned_to_user_id !== null) return false;
        if (assigneeFilter !== 'all' && assigneeFilter !== 'unassigned' && task.assigned_to_user_id !== Number(assigneeFilter)) return false;
        if (!query) return true;
        return task.title.toLowerCase().includes(query) || (task.description ?? '').toLowerCase().includes(query);
    });

    // Moves and reassignments apply on the board at once and roll back if the server refuses.
    const patchTask = (task: DevTask, changes: Partial<DevTask>, error: string) => {
        const previous = tasks;
        setTasks((current) => current.map((item) => (item.id === task.id ? { ...item, ...changes } : item)));
        router.patch(route('admin.dev-tasks.update', task.id), changes as Record<string, string | number | null>, {
            preserveScroll: true,
            onError: () => {
                setTasks(previous);
                toast.error(error);
            },
        });
    };

    const saveColumnOrder = (next: DevColumn[]) => {
        if (reordering) return;
        const previous = columns;
        setColumns(next);
        // Toast at drop time, not when the server answers; the endpoint sends no flash.
        toast.success('Columns reordered.');
        setReordering(true);
        router.patch(
            route('admin.dev-board-columns.reorder'),
            { column_ids: next.map((column) => column.id) },
            {
                preserveScroll: true,
                onFinish: () => setReordering(false),
                onError: (errors) => {
                    setColumns(previous);
                    toast.error(errors.column_ids ?? 'Could not reorder the columns.');
                },
            },
        );
    };

    const moveColumn = (column: DevColumn, step: -1 | 1) => {
        const from = columns.findIndex((item) => item.id === column.id);
        const to = from + step;
        if (from < 0 || to < 0 || to >= columns.length) return;
        saveColumnOrder(arrayMove(columns, from, to));
    };

    const clearDrag = () => {
        setActiveTaskId(null);
        setActiveColumnId(null);
        setOverColumnId(null);
    };

    const handleDragStart = (event: DragStartEvent) => {
        if (isColumnDrag(event.active.id)) {
            setLastDragKind('column');
            setActiveColumnId(columnIdFrom(event.active.id));
        } else {
            setLastDragKind('task');
            setActiveTaskId(Number(event.active.id));
        }
    };

    const handleDragEnd = (event: DragEndEvent) => {
        clearDrag();
        const { active, over } = event;
        const targetColumnId = columnIdFrom(over?.id);

        if (isColumnDrag(active.id)) {
            const from = columns.findIndex((column) => column.id === columnIdFrom(active.id));
            const to = columns.findIndex((column) => column.id === targetColumnId);
            if (from >= 0 && to >= 0 && from !== to) saveColumnOrder(arrayMove(columns, from, to));
            return;
        }

        const task = tasks.find((item) => item.id === Number(active.id));
        if (task && targetColumnId !== null && task.dev_board_column_id !== targetColumnId) {
            patchTask(task, { dev_board_column_id: targetColumnId }, 'Could not move the task.');
        }
    };

    const deleteColumn = async (column: DevColumn) => {
        const ok = await confirm({
            title: `Delete "${column.label}"?`,
            description: 'The column will be removed from the board.',
            confirmLabel: 'Delete column',
            destructive: true,
        });
        if (!ok) return;
        router.delete(route('admin.dev-board-columns.destroy', column.id), {
            preserveScroll: true,
            onError: (errors) => toast.error(errors.column ?? 'Could not delete the column.'),
        });
    };

    const lastColumn = columns[columns.length - 1];
    const activeTask = tasks.find((task) => task.id === activeTaskId);
    const activeColumn = columns.find((column) => column.id === activeColumnId);
    const openTask = formState?.taskId != null ? tasks.find((task) => task.id === formState.taskId) : undefined;

    return (
        <AppLayout breadcrumbs={breadcrumbs} fitViewport>
            <Head title="Dev Board" />

            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Dev Board</h1>
                        <p className="text-muted-foreground text-sm">Development work from To Do to Done.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => setColumnDialog({ mode: 'add', afterId: lastColumn?.id ?? null })}>
                            <Plus className="size-4" /> Add column
                        </Button>
                        <Button onClick={() => columns[0] && setFormState({ taskId: null, columnId: columns[0].id })}>
                            <Plus className="size-4" /> New task
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3">
                    <div className="relative max-w-sm min-w-[200px] flex-1">
                        <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                        <Input placeholder="Search tasks..." value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
                    </div>
                    <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
                        <SelectTrigger className="w-[180px]" aria-label="Filter by assignee">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Everyone</SelectItem>
                            <SelectItem value="unassigned">Unassigned</SelectItem>
                            {users.map((user) => (
                                <SelectItem key={user.id} value={String(user.id)}>
                                    {user.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {(query || assigneeFilter !== 'all') && (
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearch('');
                                setAssigneeFilter('all');
                            }}
                        >
                            Clear filters
                        </Button>
                    )}
                </div>

                <DndContext
                    sensors={sensors}
                    collisionDetection={boardCollision}
                    onDragStart={handleDragStart}
                    onDragOver={(event) => setOverColumnId(columnIdFrom(event.over?.id))}
                    onDragEnd={handleDragEnd}
                    onDragCancel={clearDrag}
                >
                    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain md:flex-row md:overflow-x-auto md:overflow-y-hidden md:pb-3">
                        {columns.map((column, index) => (
                            <BoardColumn
                                key={column.id}
                                column={column}
                                tasks={visible.filter((task) => task.dev_board_column_id === column.id)}
                                hasTasks={tasks.some((task) => task.dev_board_column_id === column.id)}
                                canDelete={columns.length > 1}
                                isFirst={index === 0}
                                isLast={index === columns.length - 1}
                                reordering={reordering}
                                users={users}
                                isDropTarget={
                                    overColumnId === column.id && (activeTaskId !== null || (activeColumnId !== null && activeColumnId !== column.id))
                                }
                                taskDragging={activeTaskId !== null}
                                onAddTask={() => setFormState({ taskId: null, columnId: column.id })}
                                onAddColumnAfter={() => setColumnDialog({ mode: 'add', afterId: column.id })}
                                onRename={() => setColumnDialog({ mode: 'rename', column })}
                                onChangeColor={() => setColumnDialog({ mode: 'color', column })}
                                onMove={(step) => moveColumn(column, step)}
                                onDelete={() => deleteColumn(column)}
                                onOpen={(task) => setFormState({ taskId: task.id, columnId: task.dev_board_column_id })}
                                onAssign={(task, userId) => {
                                    if (task.assigned_to_user_id !== userId) {
                                        patchTask(task, { assigned_to_user_id: userId }, 'Could not assign the task.');
                                    }
                                }}
                            />
                        ))}
                        <Button
                            variant="outline"
                            className="shrink-0 border-dashed md:w-56"
                            onClick={() => setColumnDialog({ mode: 'add', afterId: lastColumn?.id ?? null })}
                        >
                            <Plus className="size-4" /> Add column
                        </Button>
                    </div>

                    {/* The same floating copy for both: a tilted, lifted card or column that follows the pointer. */}
                    {/* A dropped column is already in its new place (the order updates at once), so its copy just
                        disappears instead of animating back to where the drag started. */}
                    <DragOverlay dropAnimation={lastDragKind === 'column' ? null : undefined}>
                        {activeTask && <TaskCard task={activeTask} users={users} overlay />}
                        {activeColumn && (
                            <ColumnPreview
                                column={activeColumn}
                                tasks={visible.filter((task) => task.dev_board_column_id === activeColumn.id)}
                                users={users}
                            />
                        )}
                    </DragOverlay>
                </DndContext>
            </div>

            {formState && (formState.taskId === null || openTask) && (
                <TaskFormModal
                    key={formState.taskId ?? 'new-' + formState.columnId}
                    task={openTask ?? null}
                    initialColumnId={formState.columnId}
                    columns={columns}
                    users={users}
                    onClose={() => setFormState(null)}
                />
            )}

            {columnDialog && (
                <ColumnDialog
                    key={columnDialog.mode === 'add' ? 'add-' + columnDialog.afterId : columnDialog.mode + '-' + columnDialog.column.id}
                    state={columnDialog}
                    columns={columns}
                    onClose={() => setColumnDialog(null)}
                />
            )}

            {confirmDialog}
        </AppLayout>
    );
}

function BoardColumn({
    column,
    tasks,
    hasTasks,
    canDelete,
    isFirst,
    isLast,
    reordering,
    users,
    isDropTarget,
    taskDragging,
    onAddTask,
    onAddColumnAfter,
    onRename,
    onChangeColor,
    onMove,
    onDelete,
    onOpen,
    onAssign,
}: {
    column: DevColumn;
    tasks: DevTask[];
    /** Whether any task (filtered or not) is in this column; such a column cannot be deleted. */
    hasTasks: boolean;
    canDelete: boolean;
    isFirst: boolean;
    isLast: boolean;
    reordering: boolean;
    users: DevUser[];
    isDropTarget: boolean;
    /** A task (not a column) is being dragged, so an empty column invites the drop. */
    taskDragging: boolean;
    onAddTask: () => void;
    onAddColumnAfter: () => void;
    onRename: () => void;
    onChangeColor: () => void;
    onMove: (step: -1 | 1) => void;
    onDelete: () => void;
    onOpen: (task: DevTask) => void;
    onAssign: (task: DevTask, userId: number | null) => void;
}) {
    // The whole column is a drop target, for tasks and for other columns. It is dragged only by its grip,
    // and like a card it stays in place, faded, while a lifted copy follows the pointer (ColumnPreview).
    const id = columnDndId(column);
    const { setNodeRef: setDropRef } = useDroppable({ id });
    const { setNodeRef: setDragRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({ id, disabled: reordering });
    const setRefs = (node: HTMLElement | null) => {
        setDropRef(node);
        setDragRef(node);
    };

    return (
        <section
            ref={setRefs}
            aria-label={column.label}
            style={{ backgroundColor: column.color ? columnTint(column.color) : undefined }}
            className={cn(
                'flex shrink-0 flex-col rounded-lg border bg-[var(--column-base)] p-3 transition-shadow [--column-base:#f5f5f5] md:h-full md:min-h-0 md:w-72 md:overflow-hidden dark:[--column-base:#17191d]',
                isDragging && 'opacity-40',
                isDropTarget && 'ring-primary/60 ring-2',
            )}
        >
            <div className="mb-3 flex shrink-0 items-center gap-1.5">
                <Button
                    variant="ghost"
                    size="icon"
                    ref={setActivatorNodeRef}
                    className="size-6 shrink-0 cursor-grab touch-none"
                    {...attributes}
                    {...listeners}
                    aria-label={'Drag to reorder ' + column.label}
                    tabIndex={-1}
                >
                    <GripVertical className="size-4" />
                </Button>
                {column.color && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: column.color }} />}
                <h2 className="text-foreground min-w-0 flex-1 text-sm font-semibold break-words">{column.label}</h2>
                <span className="bg-background text-muted-foreground flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium">
                    {tasks.length}
                </span>
                <Button variant="ghost" size="icon" className="size-7" onClick={onAddTask} aria-label={'Add a task to ' + column.label}>
                    <Plus className="size-4" />
                </Button>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7" aria-label={'Column options for ' + column.label}>
                            <MoreHorizontal className="size-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={onRename}>Rename</DropdownMenuItem>
                        <DropdownMenuItem onSelect={onChangeColor}>Change color</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem disabled={isFirst || reordering} onSelect={() => onMove(-1)}>
                            Move left
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={isLast || reordering} onSelect={() => onMove(1)}>
                            Move right
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={onAddColumnAfter}>Add column after</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                            disabled={!canDelete || hasTasks}
                            onSelect={onDelete}
                            className="text-destructive focus:text-destructive"
                            title={hasTasks ? 'Move its tasks out first' : undefined}
                        >
                            {hasTasks ? 'Delete (move tasks out first)' : 'Delete'}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <div className="min-h-[120px] space-y-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-y-contain">
                {tasks.length === 0 && (
                    <p
                        className={cn(
                            'rounded-md border border-dashed border-transparent p-2 text-xs',
                            isDropTarget && taskDragging ? 'border-primary/40 text-primary' : 'text-muted-foreground/70',
                        )}
                    >
                        {isDropTarget && taskDragging ? 'Drop task here' : 'No tasks'}
                    </p>
                )}
                {tasks.map((task) => (
                    <TaskCard key={task.id} task={task} users={users} onOpen={() => onOpen(task)} onAssign={(userId) => onAssign(task, userId)} />
                ))}
            </div>
        </section>
    );
}

/** The lifted copy of a column while it is dragged: tilted and shadowed like a dragged card. */
function ColumnPreview({ column, tasks, users }: { column: DevColumn; tasks: DevTask[]; users: DevUser[] }) {
    return (
        <section
            aria-hidden="true"
            style={{ backgroundColor: column.color ? columnTint(column.color) : undefined }}
            className="flex h-full w-full rotate-1 cursor-grabbing flex-col overflow-hidden rounded-lg border bg-[var(--column-base)] p-3 shadow-lg [--column-base:#f5f5f5] dark:[--column-base:#17191d]"
        >
            <div className="mb-3 flex shrink-0 items-center gap-1.5">
                <span className="grid size-6 shrink-0 place-items-center">
                    <GripVertical className="size-4" />
                </span>
                {column.color && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: column.color }} />}
                <span className="text-foreground min-w-0 flex-1 truncate text-sm font-semibold">{column.label}</span>
                <span className="bg-background text-muted-foreground flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium">
                    {tasks.length}
                </span>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-hidden">
                {tasks.length === 0 ? (
                    <p className="text-muted-foreground/70 p-2 text-xs">No tasks</p>
                ) : (
                    tasks.map((task) => <TaskCard key={task.id} task={task} users={users} overlay />)
                )}
            </div>
        </section>
    );
}
