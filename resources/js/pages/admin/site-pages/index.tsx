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
    const [editor, setEditor] = useState<'builder' | 'content'>('builder');
    const visiblePages = pages.filter((page) => page.path !== '/website-settings' && page.kind === editor);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Website Pages" />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Website Pages</h1>
                        <p className="text-muted-foreground max-w-2xl text-sm">
                            Open Home or a service page to drag sections and widgets on the page. Other existing pages use the separate content
                            editor.
                        </p>
                    </div>
                    <Button className="gap-2" onClick={() => setCreating(true)}>
                        <Plus className="h-4 w-4" />
                        New drag-and-drop page
                    </Button>
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Editor type">
                    <Button
                        variant={editor === 'builder' ? 'default' : 'outline'}
                        aria-pressed={editor === 'builder'}
                        onClick={() => setEditor('builder')}
                    >
                        Drag-and-drop pages
                    </Button>
                    <Button
                        variant={editor === 'content' ? 'default' : 'outline'}
                        aria-pressed={editor === 'content'}
                        onClick={() => setEditor('content')}
                    >
                        Content editors
                    </Button>
                </div>
                <p className="text-muted-foreground text-sm">
                    {editor === 'builder'
                        ? 'Click a page title to open the visual canvas. Drag blocks from the left onto the page, then select a block to edit it.'
                        : 'These pages use forms to change wording, photos and links while keeping their layouts fixed. Home models and shared settings have their own sidebar entries.'}
                </p>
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
                                {visiblePages.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="text-muted-foreground px-6 py-12 text-center">
                                            <LayoutTemplate className="mx-auto mb-2 h-6 w-6" />
                                            {editor === 'builder'
                                                ? 'No visual pages yet. Create a drag-and-drop page or import the original templates.'
                                                : 'No content-editor pages here.'}
                                        </td>
                                    </tr>
                                ) : (
                                    visiblePages.map((page) => (
                                        <tr key={page.id} className="hover:bg-muted/30">
                                            <td className="px-6 py-3">
                                                <Link href={route('admin.site-pages.edit', page.id)} className="group block min-w-0">
                                                    <span className="group-hover:text-primary block truncate font-medium group-hover:underline">
                                                        {page.title}
                                                    </span>
                                                    <span className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                                                        {page.path}
                                                        {page.kind === 'builder' && (
                                                            <span className="inline-flex items-center gap-0.5">
                                                                {' '}
                                                                · <LayoutTemplate className="h-3 w-3" /> drag and drop
                                                            </span>
                                                        )}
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
                        <DialogTitle>New drag-and-drop page</DialogTitle>
                        <DialogDescription>
                            Create a custom page in the visual builder. Choose an unused address; existing website pages are edited from the page
                            list.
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
                            placeholder="/spring-open-house"
                            onChange={(e) => form.setData('path', e.target.value)}
                        />
                        <p className="text-muted-foreground text-xs">Lower-case words and hyphens, for example /spring-open-house.</p>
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
