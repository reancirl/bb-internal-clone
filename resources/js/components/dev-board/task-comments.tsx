import { filesFromPaste, serverImageError, usePendingImages } from '@/components/dev-board/image-files';
import { AddImagesButton, ImageThumbs } from '@/components/dev-board/image-thumbs';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { type SharedData } from '@/types';
import { type DevTask, type DevTaskComment } from '@/types/dev-board';
import { router, useForm, usePage } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import { Trash2 } from 'lucide-react';
import { type ClipboardEvent, type KeyboardEvent, useState } from 'react';

type Confirm = (options: { title: string; description?: string; confirmLabel?: string; destructive?: boolean }) => Promise<boolean>;

const EMPTY_MESSAGE = 'Write a comment or attach an image.';

/**
 * The comments on an existing task: a comment box, then the comments newest first. The page keeps
 * its state across these requests (preserveState) so the panel stays open.
 */
export function TaskComments({ task, confirm }: { task: DevTask; confirm: Confirm }) {
    const currentUserId = usePage<SharedData>().props.auth.user.id;
    const images = usePendingImages();
    const [imageError, setImageError] = useState<string | null>(null);
    const form = useForm({ body: '' });

    form.transform((data) => (images.files.length > 0 ? { ...data, images: images.files } : data));

    const addImages = (files: File[]) => setImageError(images.add(files));

    const post = () => {
        if (form.processing) return;
        if (form.data.body.trim() === '' && images.files.length === 0) {
            form.setError('body', EMPTY_MESSAGE);
            return;
        }
        form.post(route('admin.dev-task-comments.store', task.id), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                form.reset();
                form.clearErrors();
                images.clear();
                setImageError(null);
            },
        });
    };

    // A screenshot pasted here belongs to the comment; stop it reaching the panel, which would
    // attach it to the task. Text pastes are left alone.
    const paste = (event: ClipboardEvent) => {
        const files = filesFromPaste(event);
        if (!files) return;
        event.preventDefault();
        event.stopPropagation();
        addImages(files);
    };

    const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            post();
        }
    };

    const remove = async (comment: DevTaskComment) => {
        const ok = await confirm({
            title: 'Delete this comment?',
            description: comment.images.length > 0 ? 'The comment and its images will be deleted.' : 'The comment will be deleted.',
            confirmLabel: 'Delete comment',
            destructive: true,
        });
        if (ok) router.delete(route('admin.dev-task-comments.destroy', [task.id, comment.id]), { preserveScroll: true, preserveState: true });
    };

    const errors = form.errors as Record<string, string | undefined>;
    const empty = form.data.body.trim() === '' && images.files.length === 0;

    return (
        <section className="space-y-3 border-t pt-4" aria-labelledby="task-comments-heading">
            <h3 id="task-comments-heading" className="text-sm font-semibold">
                Comments ({task.comments.length})
            </h3>

            <div className="space-y-2" onPaste={paste}>
                <Label htmlFor="task-comment" className="sr-only">
                    Add a comment
                </Label>
                <Textarea
                    id="task-comment"
                    rows={3}
                    value={form.data.body}
                    onChange={(event) => {
                        form.setData('body', event.target.value);
                        if (errors.body) form.clearErrors('body');
                    }}
                    onKeyDown={keyDown}
                    placeholder="Add a comment. Paste a screenshot to attach it."
                />
                <ImageThumbs
                    pending={images.pending}
                    onRemovePending={(image) => {
                        images.remove(image);
                        setImageError(null);
                    }}
                    disabled={form.processing}
                    size="sm"
                />
                <InputError message={errors.body} />
                <InputError message={imageError ?? serverImageError(errors)} />
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <AddImagesButton label="Image" onPick={addImages} disabled={form.processing} />
                    <div className="flex items-center gap-3">
                        <span className="text-muted-foreground hidden text-xs sm:inline">Ctrl+Enter to post</span>
                        <Button type="button" size="sm" onClick={post} disabled={form.processing || empty}>
                            {form.processing ? 'Posting…' : 'Post'}
                        </Button>
                    </div>
                </div>
            </div>

            {task.comments.length === 0 ? (
                <p className="text-muted-foreground text-sm">No comments yet.</p>
            ) : (
                <ul className="space-y-3">
                    {task.comments.map((comment) => (
                        <CommentItem
                            key={comment.id}
                            comment={comment}
                            canDelete={comment.user_id !== null && comment.user_id === currentUserId}
                            onDelete={() => remove(comment)}
                        />
                    ))}
                </ul>
            )}
        </section>
    );
}

function CommentItem({ comment, canDelete, onDelete }: { comment: DevTaskComment; canDelete: boolean; onDelete: () => void }) {
    const postedAt = parseISO(comment.created_at);

    return (
        <li className="bg-muted/40 space-y-2 rounded-md border p-3">
            <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-sm font-medium">{comment.author?.name ?? 'Removed user'}</span>
                <time dateTime={comment.created_at} title={format(postedAt, 'PPpp')} className="text-muted-foreground shrink-0 text-xs">
                    {format(postedAt, "MMM d, yyyy 'at' h:mm a")}
                </time>
                {canDelete && (
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:text-destructive ml-auto size-7"
                        onClick={onDelete}
                        aria-label="Delete comment"
                    >
                        <Trash2 className="size-3.5" />
                    </Button>
                )}
            </div>
            {comment.body && <p className="text-sm break-words whitespace-pre-wrap">{comment.body}</p>}
            <ImageThumbs images={comment.images} size="sm" />
        </li>
    );
}
