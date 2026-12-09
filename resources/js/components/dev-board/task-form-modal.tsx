import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { type DevColumn, type DevTask, type DevTaskPriority, type DevUser } from '@/types/dev-board';
import { router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { type FormEvent } from 'react';

type TaskForm = {
    title: string;
    description: string;
    dev_board_column_id: string;
    priority: DevTaskPriority;
    assigned_to_user_id: string;
    due_date: string;
};

/**
 * Create (no task) or edit a dev task. Mount it fresh for each task so the form starts
 * from that task's values; it closes only once the server accepts the save.
 */
export function TaskFormModal({
    task,
    initialColumnId,
    columns,
    users,
    onClose,
}: {
    task: DevTask | null;
    initialColumnId: number;
    columns: DevColumn[];
    users: DevUser[];
    onClose: () => void;
}) {
    const [confirm, confirmDialog] = useConfirm();
    const form = useForm<TaskForm>({
        title: task?.title ?? '',
        description: task?.description ?? '',
        dev_board_column_id: String(task?.dev_board_column_id ?? initialColumnId),
        priority: task?.priority ?? 'medium',
        assigned_to_user_id: task?.assigned_to_user_id ? String(task.assigned_to_user_id) : 'none',
        due_date: task?.due_date ?? '',
    });

    form.transform((data) => ({
        ...data,
        dev_board_column_id: Number(data.dev_board_column_id),
        assigned_to_user_id: data.assigned_to_user_id === 'none' ? null : Number(data.assigned_to_user_id),
    }));

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };
        if (task) {
            form.patch(route('admin.dev-tasks.update', task.id), options);
        } else {
            form.post(route('admin.dev-tasks.store'), options);
        }
    };

    const remove = async () => {
        if (!task) return;
        const ok = await confirm({
            title: 'Delete this task?',
            description: `"${task.title}" will be removed from the board. This cannot be undone.`,
            confirmLabel: 'Delete task',
            destructive: true,
        });
        if (ok) router.delete(route('admin.dev-tasks.destroy', task.id), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <>
            <Dialog open onOpenChange={(open) => !open && onClose()}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={submit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>{task ? 'Edit task' : 'New task'}</DialogTitle>
                            <DialogDescription>
                                {task?.created_by ? `Added by ${task.created_by.name}.` : 'Add a piece of development work to the board.'}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-2">
                            <Label htmlFor="task-title">Title</Label>
                            <Input
                                id="task-title"
                                value={form.data.title}
                                onChange={(event) => form.setData('title', event.target.value)}
                                placeholder="e.g. Fix the lead export"
                                autoFocus
                                required
                            />
                            <InputError message={form.errors.title} />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="task-description">Description</Label>
                            <Textarea
                                id="task-description"
                                rows={4}
                                value={form.data.description}
                                onChange={(event) => form.setData('description', event.target.value)}
                                placeholder="What needs doing, and how to test it"
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label htmlFor="task-column">Column</Label>
                                <Select value={form.data.dev_board_column_id} onValueChange={(value) => form.setData('dev_board_column_id', value)}>
                                    <SelectTrigger id="task-column">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {columns.map((column) => (
                                            <SelectItem key={column.id} value={String(column.id)}>
                                                {column.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.dev_board_column_id} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="task-priority">Priority</Label>
                                <Select value={form.data.priority} onValueChange={(value) => form.setData('priority', value as DevTaskPriority)}>
                                    <SelectTrigger id="task-priority">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="medium">Medium</SelectItem>
                                        <SelectItem value="low">Low</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.priority} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="task-assignee">Assigned to</Label>
                                <Select value={form.data.assigned_to_user_id} onValueChange={(value) => form.setData('assigned_to_user_id', value)}>
                                    <SelectTrigger id="task-assignee">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">Unassigned</SelectItem>
                                        {users.map((user) => (
                                            <SelectItem key={user.id} value={String(user.id)}>
                                                {user.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.assigned_to_user_id} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="task-due">Due date</Label>
                                <Input
                                    id="task-due"
                                    type="date"
                                    value={form.data.due_date}
                                    onChange={(event) => form.setData('due_date', event.target.value)}
                                />
                                <InputError message={form.errors.due_date} />
                            </div>
                        </div>

                        <DialogFooter className="gap-2 sm:justify-between">
                            {task ? (
                                <Button type="button" variant="ghost" className="text-destructive" onClick={remove} disabled={form.processing}>
                                    <Trash2 className="size-4" /> Delete
                                </Button>
                            ) : (
                                <span />
                            )}
                            <div className="flex gap-2">
                                <Button type="button" variant="outline" onClick={onClose}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={form.processing}>
                                    {task ? 'Save changes' : 'Add task'}
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            {confirmDialog}
        </>
    );
}
