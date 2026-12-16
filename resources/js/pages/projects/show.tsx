import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import InputError from '@/components/input-error';
import { ProjectHeader } from '@/components/projects/project-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { daysAgo, formatDay, formatShortDay } from '@/lib/dates';
import { type BreadcrumbItem } from '@/types';
import { type LogEntry } from '@/types/daily-logs';
import { PHOTO_STAGES, type PhotoStage, type ProjectPhoto, type ProjectStatus, STAGE_LABEL } from '@/types/projects';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, Camera, ClipboardCheck, NotebookPen, Pencil, Trash2 } from 'lucide-react';
import { type FormEventHandler, useState } from 'react';

interface OpenTask {
    id: number;
    number: number;
    title: string;
    status: string;
    priority: string;
    is_punch: boolean;
    due_date: string | null;
    assignee: string | null;
}

interface PageProps {
    project: {
        id: number;
        name: string;
        client_name: string | null;
        address: string | null;
        status: ProjectStatus;
        start_date: string | null;
    };
    cover: ProjectPhoto | null;
    before: ProjectPhoto | null;
    after: ProjectPhoto | null;
    photoCounts: Record<PhotoStage, number>;
    latestLog: LogEntry | null;
    logCount: number;
    openTasks: OpenTask[];
    openTaskCount: number;
    statuses: ProjectStatus[];
    isAdmin: boolean;
}

type DetailsForm = { name: string; client_name: string; address: string; status: ProjectStatus };

function lastLogLabel(day: string): string {
    const n = daysAgo(day);
    if (n <= 0) return 'today';
    if (n === 1) return 'yesterday';
    return `${n} days ago`;
}

export default function ProjectOverview({
    project,
    cover,
    before,
    after,
    photoCounts,
    latestLog,
    logCount,
    openTasks,
    openTaskCount,
    statuses,
    isAdmin,
}: PageProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Projects', href: route('projects.index') },
        { title: project.name, href: route('projects.show', project.id) },
    ];

    const [detailsOpen, setDetailsOpen] = useState(false);
    const [confirm, confirmDialog] = useConfirm();
    const form = useForm<DetailsForm>({
        name: project.name,
        client_name: project.client_name ?? '',
        address: project.address ?? '',
        status: project.status,
    });

    const openDetails = () => {
        form.setData({ name: project.name, client_name: project.client_name ?? '', address: project.address ?? '', status: project.status });
        form.clearErrors();
        setDetailsOpen(true);
    };

    const saveDetails: FormEventHandler = (e) => {
        e.preventDefault();
        form.put(route('projects.update', project.id), { preserveScroll: true, onSuccess: () => setDetailsOpen(false) });
    };

    const deleteProject = async () => {
        const ok = await confirm({
            title: 'Delete project?',
            description: `"${project.name}" will be permanently deleted with everything on it: takeoff, daily logs, photos, tasks, selections, budget and POs. This cannot be undone.`,
            confirmLabel: 'Delete project',
            destructive: true,
        });
        if (ok) router.delete(route('projects.destroy', project.id));
    };

    const totalPhotos = photoCounts.before + photoCounts.during + photoCounts.after;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={project.name} />
            {confirmDialog}

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <ProjectHeader
                    project={project}
                    active="overview"
                    actions={
                        isAdmin && (
                            <>
                                <Button variant="outline" className="gap-2" onClick={openDetails}>
                                    <Pencil className="h-4 w-4" />
                                    Edit details
                                </Button>
                                <Button variant="outline" className="text-destructive gap-2" onClick={deleteProject}>
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                </Button>
                            </>
                        )
                    }
                />

                <div className="grid gap-4 lg:grid-cols-3">
                    {/* Before & after */}
                    <Card className="lg:col-span-2">
                        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                            <CardTitle className="text-base font-semibold">Before &amp; after</CardTitle>
                            <Button variant="ghost" size="sm" className="gap-1" asChild>
                                <Link href={route('projects.photos', project.id)}>
                                    All photos ({totalPhotos})
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {before || after || !cover ? (
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <PhotoFrame photo={before} stage="before" projectId={project.id} />
                                    <PhotoFrame photo={after} stage="after" projectId={project.id} />
                                </div>
                            ) : (
                                <PhotoFrame photo={cover} stage={cover.stage} projectId={project.id} />
                            )}
                            <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                {PHOTO_STAGES.map((stage) => (
                                    <span key={stage}>
                                        {STAGE_LABEL[stage]}: <span className="text-foreground font-medium tabular-nums">{photoCounts[stage]}</span>
                                    </span>
                                ))}
                            </p>
                        </CardContent>
                    </Card>

                    <div className="flex flex-col gap-4">
                        {/* Details */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base font-semibold">Details</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                                    <dt className="text-muted-foreground">Client</dt>
                                    <dd>{project.client_name ?? '—'}</dd>
                                    <dt className="text-muted-foreground">Address</dt>
                                    <dd>{project.address ?? '—'}</dd>
                                    <dt className="text-muted-foreground">Status</dt>
                                    <dd className="capitalize">{project.status}</dd>
                                    <dt className="text-muted-foreground">Start date</dt>
                                    <dd>{project.start_date ? formatShortDay(project.start_date) : '—'}</dd>
                                </dl>
                            </CardContent>
                        </Card>

                        {/* Latest log */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                                <CardTitle className="text-base font-semibold">Latest daily log</CardTitle>
                                <Button variant="ghost" size="sm" className="gap-1" asChild>
                                    <Link href={route('projects.daily-logs', project.id)}>
                                        All logs ({logCount})
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-2 text-sm">
                                {latestLog ? (
                                    <>
                                        <p className="font-medium">
                                            {formatDay(latestLog.log_date)}{' '}
                                            <span className="text-muted-foreground font-normal">({lastLogLabel(latestLog.log_date)})</span>
                                        </p>
                                        <p className="line-clamp-4 whitespace-pre-wrap">{latestLog.notes}</p>
                                        {latestLog.issues && (
                                            <p className="flex items-start gap-1.5 text-amber-700 dark:text-amber-300">
                                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                                <span className="line-clamp-2">{latestLog.issues}</span>
                                            </p>
                                        )}
                                        <p className="text-muted-foreground text-xs">
                                            by {latestLog.author}
                                            {latestLog.photos.length > 0 &&
                                                ` · ${latestLog.photos.length} ${latestLog.photos.length === 1 ? 'photo' : 'photos'}`}
                                        </p>
                                    </>
                                ) : (
                                    <div className="text-muted-foreground flex flex-col items-start gap-2">
                                        <span className="flex items-center gap-1.5">
                                            <NotebookPen className="h-4 w-4" />
                                            No logs yet.
                                        </span>
                                        <Button size="sm" variant="outline" asChild>
                                            <Link href={route('projects.daily-logs', project.id)}>Write the first log</Link>
                                        </Button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Open tasks */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
                                <CardTitle className="text-base font-semibold">Open tasks</CardTitle>
                                <Button variant="ghost" size="sm" className="gap-1" asChild>
                                    <Link href={route('tasks.index', project.id)}>
                                        All tasks
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent className="text-sm">
                                {openTasks.length === 0 ? (
                                    <p className="text-muted-foreground flex items-center gap-1.5">
                                        <ClipboardCheck className="h-4 w-4" />
                                        Nothing open.
                                    </p>
                                ) : (
                                    <ul className="space-y-2">
                                        {openTasks.map((task) => (
                                            <li key={task.id} className="flex items-start justify-between gap-2">
                                                <span className="min-w-0">
                                                    <span className="text-muted-foreground tabular-nums">#{task.number}</span> {task.title}
                                                    {task.assignee && <span className="text-muted-foreground block text-xs">{task.assignee}</span>}
                                                </span>
                                                <span className="flex shrink-0 gap-1">
                                                    {task.is_punch && <Badge variant="outline">Punch</Badge>}
                                                    <Badge variant={task.status === 'in_progress' ? 'default' : 'secondary'}>
                                                        {task.status === 'in_progress' ? 'In progress' : 'Open'}
                                                    </Badge>
                                                </span>
                                            </li>
                                        ))}
                                        {openTaskCount > openTasks.length && (
                                            <li className="text-muted-foreground text-xs">and {openTaskCount - openTasks.length} more</li>
                                        )}
                                    </ul>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit project details</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={saveDetails} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="d-name">Name</Label>
                            <Input id="d-name" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                            <InputError message={form.errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="d-client">Client</Label>
                            <Input id="d-client" value={form.data.client_name} onChange={(e) => form.setData('client_name', e.target.value)} />
                            <InputError message={form.errors.client_name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="d-address">Address</Label>
                            <Input id="d-address" value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} />
                            <InputError message={form.errors.address} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="d-status">Status</Label>
                            <Select value={form.data.status} onValueChange={(v) => form.setData('status', v as ProjectStatus)}>
                                <SelectTrigger id="d-status" className="capitalize">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {statuses.map((s) => (
                                        <SelectItem key={s} value={s} className="capitalize">
                                            {s}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.status} />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDetailsOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Save changes
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}

/** One photo slot on the Overview, or an invitation to add one. */
function PhotoFrame({ photo, stage, projectId }: { photo: ProjectPhoto | null; stage: PhotoStage; projectId: number }) {
    return (
        <Link
            href={route('projects.photos', projectId)}
            className="group bg-muted/40 relative block aspect-[4/3] overflow-hidden rounded-md border"
            aria-label={photo ? `${STAGE_LABEL[stage]} photo` : `Add ${STAGE_LABEL[stage].toLowerCase()} photos`}
        >
            {photo ? (
                <img
                    src={photo.full_url}
                    alt={photo.caption ?? `${STAGE_LABEL[stage]} photo`}
                    className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
                />
            ) : (
                <span className="text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2 text-sm">
                    <Camera className="h-6 w-6 opacity-50" />
                    No {STAGE_LABEL[stage].toLowerCase()} photo yet
                </span>
            )}
            <span className="absolute top-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                {STAGE_LABEL[stage]}
                {photo ? ` · ${formatShortDay(photo.taken_on)}` : ''}
            </span>
        </Link>
    );
}
