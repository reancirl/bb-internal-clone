import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';

type Revision = { id: number; action: string; created_at: string; author: string };

export function CmsHistory({ type, id, version }: { type: 'page' | 'model'; id: number; version: number }) {
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState<Revision[]>([]);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [confirm, confirmDialog] = useConfirm();
    const show = async () => {
        setOpen(true);
        setLoading(true);
        setError('');
        try {
            const response = await fetch(route('admin.cms.revisions', { type, id }), { headers: { Accept: 'application/json' } });
            if (!response.ok) throw new Error();
            setRows((await response.json()).data);
        } catch {
            setError('History could not be loaded. Try again.');
        } finally {
            setLoading(false);
        }
    };
    const restore = async (revision: Revision) => {
        const ok = await confirm({
            title: 'Restore this revision as a draft?',
            description:
                'This replaces your current draft. The published website and web address stay as they are. Review the restored content before publishing.',
            confirmLabel: 'Restore draft',
        });
        if (ok) router.post(route('admin.cms.restore', revision.id), { version }, { preserveState: false });
    };
    return (
        <div className="flex flex-wrap items-center gap-3 text-sm">
            {confirmDialog}
            <Button type="button" variant="outline" size="sm" onClick={show}>
                Revision history
            </Button>
            <Link href={route('admin.cms.activity')} className="underline underline-offset-4">
                Website delivery status
            </Link>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Revision history</DialogTitle>
                        <DialogDescription>
                            Saved versions and publishing actions. Restoring creates a draft and never publishes automatically.
                        </DialogDescription>
                    </DialogHeader>
                    {loading && <p>Loading history…</p>}
                    {error && <p role="alert">{error}</p>}
                    {!loading && rows.length === 0 && !error && <p>No revisions yet. New saves are recorded here.</p>}
                    <ul className="space-y-3">
                        {rows.map((row) => (
                            <li key={row.id} className="flex items-center justify-between gap-3 rounded border p-3">
                                <div>
                                    <p className="font-medium">{row.action.replaceAll('_', ' ')}</p>
                                    <p className="text-muted-foreground text-xs">
                                        {row.author} · {new Date(row.created_at).toLocaleString()}
                                    </p>
                                </div>
                                <Button type="button" size="sm" variant="outline" onClick={() => restore(row)}>
                                    Restore draft
                                </Button>
                            </li>
                        ))}
                    </ul>
                </DialogContent>
            </Dialog>
        </div>
    );
}
