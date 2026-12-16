import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { FlashToaster } from '@/components/buffalobuilt/flash-toaster';
import { CmsHistory } from '@/components/cms/history';
import InputError from '@/components/input-error';
import { BlockCard } from '@/components/site-pages/block-card';
import { SiteUrlContext } from '@/components/site-pages/blocks';
import { sitePageConfig } from '@/components/site-pages/config';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BlogMedia } from '@/types/blog';
import { SITE_PAGE_STATUS_LABEL, type SitePageData, type SitePageEditable } from '@/types/site-pages';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Puck, type Viewports } from '@puckeditor/core';
import '@puckeditor/core/no-external.css';
import { AlertTriangle, ArrowLeft, ExternalLink, MoreHorizontal } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';

interface PageProps {
    page: SitePageEditable;
    siteUrl: string | null;
    media?: BlogMedia[];
    mediaTotal?: number;
    [key: string]: unknown;
}

const viewports: Viewports = [
    { width: 390, height: 'auto', label: 'Phone', icon: 'Smartphone' },
    { width: 768, height: 'auto', label: 'Tablet', icon: 'Tablet' },
    { width: 1280, height: 'auto', label: 'Desktop', icon: 'Monitor' },
];

export default function SitePageEdit({ page, siteUrl }: PageProps) {
    const { errors } = usePage<PageProps & { errors: Record<string, string> }>().props;
    // Puck owns the document while it is open; the server's copy only seeds it.
    const [initialData] = useState<SitePageData>(() => page.data);
    const latest = useRef<SitePageData>(page.data);
    const [version, setVersion] = useState(page.version);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState<'save' | 'publish' | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [confirm, confirmDialog] = useConfirm();

    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);

    const send = (kind: 'save' | 'publish') => {
        const url = kind === 'save' ? route('admin.site-pages.update', page.id) : route('admin.site-pages.publish', page.id);
        const options = {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setSaving(kind),
            onFinish: () => setSaving(null),
            onSuccess: (next: { props: Record<string, unknown> }) => {
                setVersion((next.props.page as SitePageEditable).version);
                setDirty(false);
            },
        };
        const data = { data: latest.current, version } as unknown as Record<string, string>;
        if (kind === 'save') router.put(url, data, options);
        else router.post(url, data, options);
    };

    const publish = async () => {
        const ok = await confirm({
            title: page.status === 'draft' ? 'Publish this page?' : 'Publish these changes?',
            description: `The website will show this version at ${page.path} within a minute.`,
            confirmLabel: 'Publish',
        });
        if (ok) send('publish');
    };

    const unpublish = async () => {
        const ok = await confirm({
            title: 'Unpublish this page?',
            description: 'The website goes back to its built-in version of this address. The draft stays here.',
            confirmLabel: 'Unpublish',
            destructive: true,
        });
        if (ok)
            router.post(
                route('admin.site-pages.unpublish', page.id),
                { version },
                {
                    preserveState: true,
                    preserveScroll: true,
                    onSuccess: (next) => {
                        setVersion((next.props.page as unknown as SitePageEditable).version);
                    },
                },
            );
    };

    const destroy = async () => {
        const ok = await confirm({
            title: 'Delete this page?',
            description:
                page.status === 'draft'
                    ? 'The draft is deleted. This cannot be undone.'
                    : 'The page is removed from the website, which goes back to its built-in version of this address. This cannot be undone.',
            confirmLabel: 'Delete page',
            destructive: true,
        });
        if (ok) {
            setDirty(false);
            router.delete(route('admin.site-pages.destroy', page.id));
        }
    };

    const errorList = Object.entries(errors ?? {}).filter(([key]) => key !== 'path');

    return (
        <SiteUrlContext.Provider value={siteUrl}>
            <Head title={`Edit ${page.title}`}>
                <link rel="preconnect" href="https://fonts.bunny.net" />
                <link href="https://fonts.bunny.net/css?family=inter:400,500,600|fraunces:400,500,600&display=swap" rel="stylesheet" />
            </Head>
            <CmsHistory type="page" id={page.id} version={version} />
            {errors.version && (
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => router.get(route('admin.site-pages.edit', page.id), {}, { preserveState: false })}
                >
                    Reload latest page (discard unsaved changes)
                </Button>
            )}
            {(errors.version || errors.revision) && (
                <p role="alert" className="text-destructive">
                    {errors.version ?? errors.revision}
                </p>
            )}
            <FlashToaster />
            {confirmDialog}

            <div className="flex h-dvh flex-col">
                {errorList.length > 0 && (
                    <div role="alert" className="border-destructive/30 bg-destructive/10 text-destructive border-b px-4 py-2 text-sm">
                        <p className="flex items-center gap-2 font-medium">
                            <AlertTriangle className="h-4 w-4" />
                            The page was not saved. Fix these first:
                        </p>
                        <ul className="mt-1 list-disc pl-10">
                            {errorList.slice(0, 8).map(([key, message]) => (
                                <li key={key}>{message}</li>
                            ))}
                            {errorList.length > 8 && <li>…and {errorList.length - 8} more.</li>}
                        </ul>
                    </div>
                )}

                <div className="min-h-0 flex-1">
                    <Puck
                        config={sitePageConfig}
                        data={initialData}
                        height="100%"
                        viewports={viewports}
                        iframe={{ enabled: true, waitForStyles: true }}
                        headerTitle={page.title}
                        headerPath={page.path}
                        onChange={(data) => {
                            latest.current = data as SitePageData;
                            setDirty(true);
                        }}
                        overrides={{
                            drawerItem: BlockCard,
                            headerActions: () => (
                                <div className="flex items-center gap-2">
                                    <Button asChild variant="ghost" size="sm" className="gap-1">
                                        <Link href={route('admin.site-pages.index')}>
                                            <ArrowLeft className="h-4 w-4" />
                                            Pages
                                        </Link>
                                    </Button>
                                    <Badge variant={page.status === 'published' ? 'default' : page.status === 'changed' ? 'outline' : 'secondary'}>
                                        {dirty ? 'Unsaved changes' : SITE_PAGE_STATUS_LABEL[page.status]}
                                    </Badge>
                                    <Button variant="outline" size="sm" disabled={saving !== null || !dirty} onClick={() => send('save')}>
                                        {saving === 'save' ? 'Saving…' : 'Save draft'}
                                    </Button>
                                    <Button size="sm" disabled={saving !== null || (!dirty && page.status === 'published')} onClick={publish}>
                                        {saving === 'publish' ? 'Publishing…' : 'Publish'}
                                    </Button>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button variant="ghost" size="icon" aria-label="More page actions">
                                                <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>Change address</DropdownMenuItem>
                                            {siteUrl && page.status !== 'draft' && (
                                                <DropdownMenuItem asChild>
                                                    <a href={`${siteUrl}${page.path}`} target="_blank" rel="noreferrer">
                                                        View on website <ExternalLink className="ml-auto h-3.5 w-3.5" />
                                                    </a>
                                                </DropdownMenuItem>
                                            )}
                                            {page.status !== 'draft' && <DropdownMenuItem onSelect={unpublish}>Unpublish</DropdownMenuItem>}
                                            <DropdownMenuSeparator />
                                            <DropdownMenuItem className="text-destructive" onSelect={destroy}>
                                                Delete page
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            ),
                        }}
                    />
                </div>
            </div>

            <SettingsDialog key={version} page={page} version={version} onSaved={setVersion} open={settingsOpen} onOpenChange={setSettingsOpen} />
        </SiteUrlContext.Provider>
    );
}

function SettingsDialog({
    page,
    version,
    onSaved,
    open,
    onOpenChange,
}: {
    page: SitePageEditable;
    version: number;
    onSaved: (version: number) => void;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const form = useForm({ path: page.path, version });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.patch(route('admin.site-pages.settings', page.id), {
            preserveState: true,
            preserveScroll: true,
            onSuccess: (next) => {
                onSaved((next.props.page as unknown as SitePageEditable).version);
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <form onSubmit={submit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>Change address</DialogTitle>
                        <DialogDescription>
                            {page.status === 'draft'
                                ? 'Where the page will appear on the website. The title is in the page fields on the right.'
                                : 'This page is live: the new address takes effect at once, and the old address shows the website’s built-in page again.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="settings-path">Address</Label>
                        <Input id="settings-path" value={form.data.path} maxLength={150} onChange={(e) => form.setData('path', e.target.value)} />
                        <InputError message={form.errors.path} />
                        <InputError message={form.errors.version} />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            Save
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
