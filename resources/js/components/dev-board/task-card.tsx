import { PriorityBadge } from '@/components/leads/priority-badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { type DevTask, type DevUser } from '@/types/dev-board';
import { useDraggable } from '@dnd-kit/core';
import { format, isBefore, parseISO, startOfToday } from 'date-fns';
import { Calendar, CheckCircle2, ChevronDown, Image as ImageIcon, MessageSquare, User } from 'lucide-react';
import type { PointerEvent } from 'react';

// Keeps a press on a control from starting a card drag.
const stopDrag = (event: PointerEvent) => event.stopPropagation();

export function TaskCard({
    task,
    users,
    onOpen,
    onAssign,
    overlay = false,
}: {
    task: DevTask;
    users: DevUser[];
    onOpen?: () => void;
    onAssign?: (userId: number | null) => void;
    /** The copy that follows the pointer while dragging. */
    overlay?: boolean;
}) {
    // Only the pointer listeners go on the card: dnd-kit's attributes would make it role="button",
    // which hides the edit button and assignee menu inside it from screen readers.
    const { listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, disabled: overlay });
    const assignee = users.find((user) => user.id === task.assigned_to_user_id);
    // completed_at is set only while the task sits in a column that marks done.
    const done = task.completed_at !== null;
    // Due today is not overdue; only days before today are.
    const overdue = !done && task.due_date !== null && isBefore(parseISO(task.due_date), startOfToday());
    // The task's own images; images posted in comments are not counted here.
    const imageCount = task.images.length;
    const commentCount = task.comments.length;

    return (
        <div
            ref={overlay ? undefined : setNodeRef}
            {...(overlay ? {} : listeners)}
            className={cn(
                'group bg-card text-card-foreground relative cursor-grab rounded-lg border p-3 shadow-sm transition-shadow hover:shadow-md dark:bg-[#22252b]',
                overdue ? 'border-[#bf7777] dark:border-[#a46767]' : 'border-[#b8bec7] dark:border-[#616975]',
                isDragging && 'opacity-40',
                overlay && 'rotate-1 shadow-lg',
            )}
        >
            {onOpen && (
                <button
                    type="button"
                    aria-label={'Edit ' + task.title}
                    className="absolute inset-0 z-10 cursor-pointer rounded-lg"
                    onClick={(event) => {
                        event.stopPropagation();
                        onOpen();
                    }}
                />
            )}

            <div className="space-y-2">
                <h3 className={cn('text-sm leading-snug font-semibold break-words', done && 'text-muted-foreground line-through')}>{task.title}</h3>
                <PriorityBadge priority={task.priority} />
                {task.description && <p className="text-muted-foreground line-clamp-2 text-xs whitespace-pre-line">{task.description}</p>}

                {(imageCount > 0 || commentCount > 0) && (
                    <div className="text-muted-foreground flex items-center gap-3 text-xs">
                        {imageCount > 0 && (
                            <span className="flex items-center gap-1" title={`${imageCount} image${imageCount === 1 ? '' : 's'}`}>
                                <ImageIcon className="h-3 w-3" aria-hidden="true" />
                                <span className="sr-only">Images:</span>
                                {imageCount}
                            </span>
                        )}
                        {commentCount > 0 && (
                            <span className="flex items-center gap-1" title={`${commentCount} comment${commentCount === 1 ? '' : 's'}`}>
                                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                                <span className="sr-only">Comments:</span>
                                {commentCount}
                            </span>
                        )}
                    </div>
                )}

                {done && task.completed_at ? (
                    <div className="flex items-center gap-1.5 text-xs text-green-700 dark:text-green-400">
                        <CheckCircle2 className="h-3 w-3" />
                        Done {format(parseISO(task.completed_at), 'MMM d')}
                    </div>
                ) : (
                    task.due_date && (
                        <div
                            className={cn(
                                'flex items-center gap-1.5 text-xs',
                                overdue ? 'font-bold text-red-600 dark:text-red-400' : 'text-muted-foreground',
                            )}
                        >
                            <Calendar className="h-3 w-3" />
                            {overdue ? 'Overdue: ' : 'Due: '}
                            {format(parseISO(task.due_date), 'MMM d')}
                        </div>
                    )
                )}

                {onAssign ? (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-muted-foreground relative z-20 -ml-2 h-7 max-w-full gap-1.5 px-2 text-xs font-normal"
                                onPointerDown={stopDrag}
                                aria-label={'Assign ' + task.title}
                            >
                                <User className="h-3 w-3 shrink-0" />
                                <span className="truncate">{assignee?.name ?? 'Assign'}</span>
                                <ChevronDown className="h-3 w-3 shrink-0" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto" onPointerDown={stopDrag}>
                            <DropdownMenuLabel>Assign to</DropdownMenuLabel>
                            <DropdownMenuRadioGroup
                                value={task.assigned_to_user_id === null ? 'none' : String(task.assigned_to_user_id)}
                                onValueChange={(value) => onAssign(value === 'none' ? null : Number(value))}
                            >
                                <DropdownMenuRadioItem value="none">Unassigned</DropdownMenuRadioItem>
                                {users.map((user) => (
                                    <DropdownMenuRadioItem key={user.id} value={String(user.id)}>
                                        {user.name}
                                    </DropdownMenuRadioItem>
                                ))}
                            </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                ) : (
                    assignee && (
                        <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
                            <User className="h-3 w-3" />
                            {assignee.name}
                        </div>
                    )
                )}
            </div>
        </div>
    );
}
