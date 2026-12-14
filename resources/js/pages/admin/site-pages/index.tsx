import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { SITE_PAGE_STATUS_LABEL, type SitePageListItem, type SitePageStatus } from '@/types/site-pages';
import { Head, Link, useForm } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import { ExternalLink, LayoutTemplate, Lock, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';

interface PageProps {
    pages: SitePageListItem[];
    siteUrl: string | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin Dashboard', href: '/admin/dashboard' },
    { title: 'Website Pages', href: '/admin/site-pages' },
];

const STATUS_VARIANT: Record<SitePageStatus, 'default' | 'secondary' | 'outline'> = {
    published: 'default',
    changed: 'outline',
    draft: 'secondary',
};

const formatDate = (iso: string | null) => (iso ? format(parseISO(iso), 'MMM d, yyyy') : '—');

export default function SitePagesIndex({ pages, siteUrl }: PageProps) {
    const [creating, setCreating] = useState(false);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Website Pages" />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Website Pages</h1>
                        <p className="text-muted-foreground max-w-2xl text-sm">
                            Build new website pages from blocks, or edit the words, photos and links of the website's own pages (marked{' '}
                            <Lock className="inline h-3 w-3" /> design locked). Unpublish a page to bring back the website's built-in version.
                        </p>
                    </div>
                    <Button className="gap-2" onClick={() => setCreating(true)}>
                        <Plus className="h-4 w-4" />
                        New page
                    </Button>
                </div>

                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[40rem] text-sm">
                            <thead className="bg-muted/50">
                                <tr className="text-muted-foreground text-left text-xs font-semibold tracking-wider uppercase">
                                    <th className="px-6 py-3">Page</th>
                                    <th className="px-6 py-3">Status</th>
                                    <th className="px-6 py-3">Published</th>
                                    <th className="px-6 py-3">Last edited</th>
                                </tr>
                            </thead>
                            <tbody className="divide-border divide-y">
                                {pages.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="text-muted-foreground px-6 py-12 text-center">
                                            <LayoutTemplate className="mx-auto mb-2 h-6 w-6" />
                                            No pages yet. Create one to start building.
                                        </td>
                                    </tr>
                                ) : (
                                    pages.map((page) => (
                                        <tr key={page.id} className="hover:bg-muted/30">
                                            <td className="px-6 py-3">
                                                <Link href={route('admin.site-pages.edit', page.id)} className="group block min-w-0">
                                                    <span className="group-hover:text-primary block truncate font-medium group-hover:underline">
                                                        {page.title}
                                                    </span>
                                                    <span className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                                                        {page.path}
                                                        {page.kind === 'content' && (
                                                            <span className="inline-flex items-center gap-0.5" title="Text, photos and links only">
                                                                · <Lock className="h-3 w-3" /> design locked
                                                            </span>
                                                        )}
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className="px-6 py-3">
                                                <Badge variant={STATUS_VARIANT[page.status]}>{SITE_PAGE_STATUS_LABEL[page.status]}</Badge>
                                            </td>
                                            <td className="text-muted-foreground px-6 py-3 tabular-nums">
                                                <span className="inline-flex items-center gap-2">
                                                    {formatDate(page.published_at)}
                                                    {siteUrl && page.status !== 'draft' && (
                                                        <a
                                                            href={`${siteUrl}${page.path}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="hover:text-foreground"
                                                            aria-label={`Open ${page.path} on the website`}
                                                        >
                                                            <ExternalLink className="h-3.5 w-3.5" />
                                                        </a>
                                                    )}
                                                </span>
                                            </td>
                                            <td className="text-muted-foreground px-6 py-3 tabular-nums">
                                                {formatDate(page.updated_at)}
                                                {page.updated_by && <span className="block text-xs">{page.updated_by}</span>}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            </div>

            <NewPageDialog open={creating} onOpenChange={setCreating} />
        </AppLayout>
    );
}

function NewPageDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const form = useForm({ title: '', path: '' });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(route('admin.site-pages.store'), { onSuccess: () => form.reset() });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>New website page</DialogTitle>
                        <DialogDescription>
                            The address is where the page appears on the website. Use the address of an existing page to replace it once published.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="page-title">Title</Label>
                        <Input
                            id="page-title"
                            value={form.data.title}
                            maxLength={150}
                            onChange={(e) => form.setData('title', e.target.value)}
                            autoFocus
                        />
                        <InputError message={form.errors.title} />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="page-path">Address</Label>
                        <Input
                            id="page-path"
                            value={form.data.path}
                            maxLength={150}
                            placeholder="/services/eifs"
                            onChange={(e) => form.setData('path', e.target.value)}
                        />
                        <p className="text-muted-foreground text-xs">Lower-case words and hyphens, for example /services/eifs.</p>
                        <InputError message={form.errors.path} />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            Create page
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
