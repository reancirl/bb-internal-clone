import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { LogCard } from '@/components/daily-logs/log-card';
import { LogFormModal } from '@/components/daily-logs/log-form-modal';
import { LogPhotoViewer, type LogPhotoViewerState } from '@/components/daily-logs/log-photo-viewer';
import { ProjectHeader } from '@/components/projects/project-tabs';
import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { formatDay } from '@/lib/dates';
import { type BreadcrumbItem } from '@/types';
import { type LogEntry } from '@/types/daily-logs';
import { type ProjectHeaderInfo } from '@/types/projects';
import { Head, Link, router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, NotebookPen, Plus } from 'lucide-react';
import { useState } from 'react';

interface PageProps {
    project: ProjectHeaderInfo;
    logs: {
        data: LogEntry[];
        current_page: number;
        last_page: number;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    weatherOptions: string[];
}

export default function ProjectDailyLogs({ project, logs, weatherOptions }: PageProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Projects', href: route('projects.index') },
        { title: project.name, href: route('projects.show', project.id) },
        { title: 'Daily Logs', href: route('projects.daily-logs', project.id) },
    ];

    const [confirm, confirmDialog] = useConfirm();
    const [modal, setModal] = useState<'new' | LogEntry | null>(null);
    const [viewer, setViewer] = useState<LogPhotoViewerState | null>(null);

    // Keep the edit modal in step with fresh props after a photo round-trip.
    const modalState = modal !== null && modal !== 'new' ? (logs.data.find((l) => l.id === modal.id) ?? modal) : modal;

    const deleteLog = async (log: LogEntry) => {
        const ok = await confirm({
            title: 'Delete this log?',
            description: `The ${formatDay(log.log_date)} log and its photos will be permanently deleted.`,
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) router.delete(route('daily-logs.destroy', log.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Daily Logs — ${project.name}`} />
            {confirmDialog}

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <ProjectHeader
                    project={project}
                    active="daily-logs"
                    actions={
                        <Button className="gap-2" onClick={() => setModal('new')}>
                            <Plus className="h-4 w-4" />
                            New Log
                        </Button>
                    }
                />

                {logs.data.length === 0 ? (
                    <div className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
                        <NotebookPen className="text-muted-foreground/40 h-10 w-10" />
                        <div>
                            <p className="text-foreground font-medium">No logs for this project yet</p>
                            <p className="text-muted-foreground text-sm">Record what happened on site: progress, weather, crew, and any issues.</p>
                        </div>
                        <Button className="gap-2" onClick={() => setModal('new')}>
                            <Plus className="h-4 w-4" />
                            New Log
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <p className="text-muted-foreground text-sm">
                            {logs.total} {logs.total === 1 ? 'log' : 'logs'}, newest first
                        </p>
                        {logs.data.map((log) => (
                            <LogCard
                                key={log.id}
                                log={log}
                                onEdit={setModal}
                                onDelete={deleteLog}
                                onOpenPhoto={(l, index) => setViewer({ photos: l.photos, index })}
                            />
                        ))}

                        {logs.last_page > 1 && (
                            <div className="flex items-center justify-center gap-3 pt-2">
                                <Button variant="outline" size="sm" disabled={!logs.prev_page_url} asChild={!!logs.prev_page_url}>
                                    {logs.prev_page_url ? (
                                        <Link href={logs.prev_page_url} preserveScroll={false}>
                                            <ChevronLeft className="h-4 w-4" />
                                            Newer
                                        </Link>
                                    ) : (
                                        <span>
                                            <ChevronLeft className="h-4 w-4" />
                                            Newer
                                        </span>
                                    )}
                                </Button>
                                <span className="text-muted-foreground text-sm tabular-nums">
                                    Page {logs.current_page} of {logs.last_page}
                                </span>
                                <Button variant="outline" size="sm" disabled={!logs.next_page_url} asChild={!!logs.next_page_url}>
                                    {logs.next_page_url ? (
                                        <Link href={logs.next_page_url} preserveScroll={false}>
                                            Older
                                            <ChevronRight className="h-4 w-4" />
                                        </Link>
                                    ) : (
                                        <span>
                                            Older
                                            <ChevronRight className="h-4 w-4" />
                                        </span>
                                    )}
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <LogFormModal state={modalState} defaultProjectId={project.id} weatherOptions={weatherOptions} onClose={() => setModal(null)} />
            <LogPhotoViewer state={viewer} onChange={setViewer} />
        </AppLayout>
    );
}
