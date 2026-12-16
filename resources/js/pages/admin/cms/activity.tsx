import { Button } from '@/components/ui/button';
import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import { useEffect } from 'react';

type Refresh = {
    id: number;
    state: string;
    paths: string[];
    tags: string[];
    attempts: number;
    last_error: string | null;
    delivered_at: string | null;
    created_at: string;
};
const labels: Record<string, string> = {
    queued: 'Queued',
    running: 'Sending',
    delivered: 'Delivered to website',
    retrying: 'Retry scheduled',
    failed: 'Failed',
    unconfigured: 'Connection not configured',
};
export default function CmsActivity({ refreshes }: { refreshes: Refresh[] }) {
    const pending = refreshes.some((row) => ['queued', 'running', 'retrying'].includes(row.state));
    useEffect(() => {
        if (!pending) return;
        const timer = setInterval(() => router.reload({ only: ['refreshes'] }), 5000);
        return () => clearInterval(timer);
    }, [pending]);
    return (
        <AppLayout breadcrumbs={[{ title: 'CMS activity', href: route('admin.cms.activity') }]}>
            <Head title="CMS activity" />
            <div className="space-y-5 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold">Website delivery status</h1>
                    <p className="text-muted-foreground text-sm">
                        A delivered request means the website accepted the refresh. Open the page to verify the final appearance. Queued requests need
                        the queue worker.
                    </p>
                </div>
                <Button variant="outline" onClick={() => router.reload({ only: ['refreshes'] })}>
                    Refresh status
                </Button>
                {refreshes.length === 0 && <p>No website refreshes have been requested yet.</p>}
                <div className="space-y-3">
                    {refreshes.map((row) => (
                        <article key={row.id} className="space-y-2 rounded border p-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h2 className="font-semibold">{labels[row.state] ?? row.state}</h2>
                                <span className="text-muted-foreground text-xs">
                                    {new Date(row.created_at).toLocaleString()} · {row.attempts} attempts
                                </span>
                            </div>
                            <p className="text-sm break-words">
                                {row.paths.join(', ') || 'Shared website content'}
                                {row.tags.length > 0 && ` · ${row.tags.join(', ')}`}
                            </p>
                            {row.last_error && (
                                <p role="alert" className="text-destructive text-sm">
                                    {row.last_error}
                                </p>
                            )}
                            {['failed', 'unconfigured'].includes(row.state) && (
                                <Button size="sm" onClick={() => router.post(route('admin.cms.retry', row.id))}>
                                    Retry delivery
                                </Button>
                            )}
                        </article>
                    ))}
                </div>
            </div>
        </AppLayout>
    );
}
