import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { LogCard } from '@/components/daily-logs/log-card';
import { LogFormModal } from '@/components/daily-logs/log-form-modal';
import { LogPhotoViewer, type LogPhotoViewerState } from '@/components/daily-logs/log-photo-viewer';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatDay } from '@/lib/dates';
import { type BreadcrumbItem } from '@/types';
import { type LogEntry, type ProjectOption } from '@/types/daily-logs';
import { Head, router } from '@inertiajs/react';
import { NotebookPen, Plus } from 'lucide-react';
import { useState } from 'react';

interface LinkPaginated<T> {
    data: T[];
    links: Array<{ url: string | null; label: string; active: boolean }>;
    total: number;
}

interface DailyLogsProps {
    logs: LinkPaginated<LogEntry>;
    projects: ProjectOption[];
    filters: { project: number | null };
    weatherOptions: string[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Daily Logs', href: '/daily-logs' },
];

export default function DailyLogs({ logs, projects, filters, weatherOptions }: DailyLogsProps) {
    const [confirm, confirmDialog] = useConfirm();
    const [modal, setModal] = useState<'new' | LogEntry | null>(null);
    const [viewer, setViewer] = useState<LogPhotoViewerState | null>(null);

    // Keep the edit modal's log in sync with fresh server props (e.g. after a
    // photo upload/delete round-trip refreshes the page data).
    const modalState = modal !== null && modal !== 'new' ? (logs.data.find((l) => l.id === modal.id) ?? modal) : modal;

    const filterByProject = (value: string) => {
        router.get(route('daily-logs.index'), value === 'all' ? {} : { project: value }, { preserveState: true });
    };

    const deleteLog = async (log: LogEntry) => {
        const ok = await confirm({
            title: 'Delete this log?',
            description: `The ${formatDay(log.log_date)} log for ${log.project_name} and its photos will be permanently deleted.`,
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) router.delete(route('daily-logs.destroy', log.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Daily Logs" />
            {confirmDialog}

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Daily Logs</h1>
                        <p className="text-muted-foreground text-sm">Field documentation: what happened on site, day by day.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Select value={filters.project?.toString() ?? 'all'} onValueChange={filterByProject}>
                            <SelectTrigger className="w-52">
                                <SelectValue placeholder="All projects" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All projects</SelectItem>
                                {projects.map((p) => (
                                    <SelectItem key={p.id} value={p.id.toString()}>
                                        {p.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button className="gap-2" onClick={() => setModal('new')}>
                            <Plus className="h-4 w-4" />
                            New Log
                        </Button>
                    </div>
                </div>

                {logs.data.length === 0 ? (
                    <div className="flex min-h-64 flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed p-8 text-center">
                        <NotebookPen className="text-muted-foreground/40 h-10 w-10" />
                        <div>
                            <p className="text-foreground font-medium">No logs yet</p>
                            <p className="text-muted-foreground text-sm">Record the first daily log: progress, weather, crew, and any issues.</p>
                        </div>
                        <Button className="gap-2" onClick={() => setModal('new')}>
                            <Plus className="h-4 w-4" />
                            New Log
                        </Button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {logs.data.map((log) => (
                            <LogCard
                                key={log.id}
                                log={log}
                                showProject
                                onEdit={setModal}
                                onDelete={deleteLog}
                                onOpenPhoto={(l, index) => setViewer({ photos: l.photos, index })}
                            />
                        ))}

                        {logs.links.length > 3 && (
                            <div className="flex flex-wrap justify-center gap-1 pt-2">
                                {logs.links.map((link, i) =>
                                    link.url ? (
                                        <Button
                                            key={i}
                                            variant={link.active ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => router.get(link.url!, {}, { preserveState: true })}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ) : (
                                        <Button key={i} variant="outline" size="sm" disabled dangerouslySetInnerHTML={{ __html: link.label }} />
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <LogFormModal
                state={modalState}
                projects={projects}
                weatherOptions={weatherOptions}
                defaultProjectId={filters.project}
                onClose={() => setModal(null)}
            />
            <LogPhotoViewer state={viewer} onChange={setViewer} />
        </AppLayout>
    );
}
