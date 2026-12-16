import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { SidePanel } from '@/components/buffalobuilt/side-panel';
import { filesFromPaste, imageBatchError, serverImageError, usePendingImages } from '@/components/dev-board/image-files';
import { AddImagesButton, ImageThumbs } from '@/components/dev-board/image-thumbs';
import { TaskComments } from '@/components/dev-board/task-comments';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { type DevColumn, type DevTask, type DevTaskImage, type DevTaskPriority, type DevUser } from '@/types/dev-board';
import { router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { type ClipboardEvent, type FormEvent, useState } from 'react';

type TaskForm = {
    title: string;
    description: string;
    dev_board_column_id: string;
    priority: DevTaskPriority;
    assigned_to_user_id: string;
    due_date: string;
};

/**
 * Create (no task) or edit a dev task in a panel that slides in from the right. Mount it fresh for
 * each task so the form starts from that task's values; pass the task from the latest props so new
 * images and comments show. It closes once the server accepts the save.
 *
 * Images: on a new task they wait as previews and go up with the task; on an existing task each
 * batch uploads straight away. A screenshot pasted anywhere in the panel is added to the task,
 * except inside the comment box, which keeps it for the comment.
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
    const pendingImages = usePendingImages();
    const [imageError, setImageError] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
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
        ...(!task && pendingImages.files.length > 0 ? { images: pendingImages.files } : {}),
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

    const addImages = (files: File[]) => {
        if (!task) {
            setImageError(pendingImages.add(files));
            return;
        }

        const error = imageBatchError(files);
        setImageError(error);
        if (error || uploading) return;
        router.post(
            route('admin.dev-task-images.store', task.id),
            { images: files },
            {
                forceFormData: true,
                preserveScroll: true,
                preserveState: true,
                onStart: () => setUploading(true),
                onFinish: () => setUploading(false),
                onError: (errors) => setImageError(serverImageError(errors) ?? 'Could not upload the images.'),
            },
        );
    };

    const removeImage = async (image: DevTaskImage) => {
        if (!task) return;
        const ok = await confirm({
            title: 'Remove this image?',
            description: `"${image.original_name}" will be deleted from the task.`,
            confirmLabel: 'Remove image',
            destructive: true,
        });
        if (ok) router.delete(route('admin.dev-task-images.destroy', [task.id, image.id]), { preserveScroll: true, preserveState: true });
    };

    // The comment box stops its own image pastes, so anything image-only that arrives here is for the task.
    const paste = (event: ClipboardEvent) => {
        const files = filesFromPaste(event);
        if (!files) return;
        event.preventDefault();
        addImages(files);
    };

    const remove = async () => {
        if (!task) return;
        const ok = await confirm({
            title: 'Delete this task?',
            description: `"${task.title}" will be removed from the board, with its comments and images. This cannot be undone.`,
            confirmLabel: 'Delete task',
            destructive: true,
        });
        if (ok) router.delete(route('admin.dev-tasks.destroy', task.id), { preserveScroll: true, onSuccess: onClose });
    };

    const busy = form.processing || uploading;

    return (
        <>
            <SidePanel
                open
                onOpenChange={(open) => !open && onClose()}
                title={task ? 'Edit task' : 'New task'}
                description={task?.created_by ? `Added by ${task.created_by.name}.` : 'Add a piece of development work to the board.'}
                onSubmit={submit}
                onPaste={paste}
                footer={
                    <>
                        {task ? (
                            <Button type="button" variant="ghost" className="text-destructive" onClick={remove} disabled={busy}>
                                <Trash2 className="size-4" /> Delete
                            </Button>
                        ) : (
                            <span />
                        )}
                        <div className="flex gap-2">
                            <Button type="button" variant="outline" onClick={onClose}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={busy}>
                                {task ? 'Save changes' : 'Add task'}
                            </Button>
                        </div>
                    </>
                }
            >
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

                <section className="space-y-2" aria-labelledby="task-images-heading">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 id="task-images-heading" className="text-sm font-medium">
                            Images
                        </h3>
                        <div className="flex items-center gap-3">
                            {uploading && <span className="text-muted-foreground text-xs">Uploading…</span>}
                            <AddImagesButton label="Add image" onPick={addImages} disabled={busy} />
                        </div>
                    </div>
                    <ImageThumbs
                        images={task?.images ?? []}
                        pending={pendingImages.pending}
                        onRemoveImage={removeImage}
                        onRemovePending={(image) => {
                            pendingImages.remove(image);
                            setImageError(null);
                        }}
                        disabled={busy}
                    />
                    {(task?.images.length ?? 0) === 0 && pendingImages.pending.length === 0 && (
                        <p className="text-muted-foreground text-xs">
                            JPG, PNG, GIF or WebP, up to 10 MB each. Paste a screenshot (Ctrl+V) to add it.
                        </p>
                    )}
                    {!task && pendingImages.pending.length > 0 && (
                        <p className="text-muted-foreground text-xs">These upload when you add the task.</p>
                    )}
                    <InputError message={imageError ?? serverImageError(form.errors as Record<string, string | undefined>)} />
                </section>

                {task && <TaskComments task={task} confirm={confirm} />}
            </SidePanel>
            {confirmDialog}
        </>
    );
}
