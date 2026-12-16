import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { CmsHistory } from '@/components/cms/history';
import { SiteUrlContext } from '@/components/site-pages/blocks';
import { ContentFieldInput, emptyValue, type FieldErrors } from '@/components/site-pages/content-fields';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { SITE_PAGE_STATUS_LABEL, type ContentPageEditable, type ContentSection, type ContentValue, type ContentValues } from '@/types/site-pages';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, ExternalLink, Lock, MoreHorizontal } from 'lucide-react';
import { useEffect } from 'react';

interface PageProps {
    page: ContentPageEditable;
    sections: ContentSection[];
    defaults: ContentValues;
    siteUrl: string | null;
}

/**
 * Editor for one of the website's own pages (FEAT-018): its text, photos and links in a form,
 * section by section. The layout stays in the website's code, so nothing here can change it.
 */
export default function SiteContentEdit({ page, sections, defaults, siteUrl }: PageProps) {
    const form = useForm<{ values: ContentValues; version: number }>({ values: page.values, version: page.version });
    const [confirm, confirmDialog] = useConfirm();
    const errors = form.errors as FieldErrors;

    useEffect(() => {
        if (!form.isDirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [form.isDirty]);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Admin Dashboard', href: '/admin/dashboard' },
        { title: 'Website Pages', href: route('admin.site-pages.index') },
        { title: page.title, href: route('admin.site-pages.edit', page.id) },
    ];

    const setField = (section: string, field: string, value: ContentValue) =>
        form.setData('values', { ...form.data.values, [section]: { ...(form.data.values[section] ?? {}), [field]: value } });

    const options = {
        preserveScroll: true,
        onSuccess: (next: { props: Record<string, unknown> }) => {
            const saved = next.props.page as ContentPageEditable;
            const data = { values: saved.values, version: saved.version };
            form.setData(data);
            form.setDefaults(data);
        },
    };

    const save = () => form.put(route('admin.site-pages.update', page.id), options);

    const publish = async () => {
        const ok = await confirm({
            title: page.status === 'draft' ? 'Publish this page?' : 'Publish these changes?',
            description: `The website will show this text at ${page.path} within a minute. The design does not change.`,
            confirmLabel: 'Publish',
        });
        if (ok) form.post(route('admin.site-pages.publish', page.id), options);
    };

    const unpublish = async () => {
        const ok = await confirm({
            title: 'Unpublish this page?',
            description: 'The website goes back to the text written in its code. Your draft stays here.',
            confirmLabel: 'Unpublish',
            destructive: true,
        });
        if (ok) router.post(route('admin.site-pages.unpublish', page.id), { version: form.data.version }, { ...options, preserveState: true });
    };

    const errorCount = Object.keys(errors).length;

    return (
        <SiteUrlContext.Provider value={siteUrl}>
            <AppLayout breadcrumbs={breadcrumbs}>
                <Head title={`Edit ${page.title}`} />
                <CmsHistory type="page" id={page.id} version={form.data.version} />
                {form.errors.version && (
                    <p role="alert" className="text-destructive">
                        {form.errors.version}
                    </p>
                )}
                {confirmDialog}
                {form.errors.version && (
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.get(route('admin.site-pages.edit', page.id), {}, { preserveState: false })}
                    >
                        Reload latest content (discard unsaved changes)
                    </Button>
                )}

                <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                    <div className="bg-background/95 sticky top-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
                        <div className="min-w-0">
                            <h1 className="text-foreground truncate text-xl font-semibold">{page.title}</h1>
                            <p className="text-muted-foreground flex items-center gap-1 text-xs">
                                <Lock className="h-3 w-3" />
                                {page.path} · text, photos and links only; the design is locked
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Badge variant={page.status === 'published' ? 'default' : page.status === 'changed' ? 'outline' : 'secondary'}>
                                {form.isDirty ? 'Unsaved changes' : SITE_PAGE_STATUS_LABEL[page.status]}
                            </Badge>
                            <Button variant="outline" size="sm" disabled={form.processing || !form.isDirty} onClick={save}>
                                Save draft
                            </Button>
                            <Button size="sm" disabled={form.processing || (!form.isDirty && page.status === 'published')} onClick={publish}>
                                Publish
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="More page actions">
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    {siteUrl && (
                                        <DropdownMenuItem asChild>
                                            <a href={`${siteUrl}${page.path}`} target="_blank" rel="noreferrer">
                                                View on website <ExternalLink className="ml-auto h-3.5 w-3.5" />
                                            </a>
                                        </DropdownMenuItem>
                                    )}
                                    {page.status !== 'draft' && <DropdownMenuItem onSelect={unpublish}>Unpublish</DropdownMenuItem>}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>

                    {errorCount > 0 && (
                        <div role="alert" className="border-destructive/30 bg-destructive/10 text-destructive rounded-md border px-4 py-2 text-sm">
                            <p className="flex items-center gap-2 font-medium">
                                <AlertTriangle className="h-4 w-4" />
                                The page was not saved. Fix the {errorCount === 1 ? 'field' : `${errorCount} fields`} marked below.
                            </p>
                        </div>
                    )}

                    <div className="grid gap-6 lg:grid-cols-[14rem_1fr]">
                        <nav aria-label="Page sections" className="hidden lg:block">
                            <ol className="sticky top-24 space-y-1 text-sm">
                                {sections.map((section) => (
                                    <li key={section.key}>
                                        <a
                                            href={`#section-${section.key}`}
                                            className="text-muted-foreground hover:bg-muted hover:text-foreground block rounded px-2 py-1"
                                        >
                                            {section.label}
                                        </a>
                                    </li>
                                ))}
                            </ol>
                        </nav>

                        <div className="max-w-3xl space-y-6">
                            <p className="text-muted-foreground text-sm">
                                Change the words, photos and links of this page. Saving keeps a draft; the website changes when you publish. Empty
                                text and lists stay empty after publishing. Use original restores the starting content.
                            </p>
                            {sections.map((section) => (
                                <Card key={section.key} id={`section-${section.key}`} className="scroll-mt-24 gap-0 p-6">
                                    <h2 className="text-base font-semibold">{section.label}</h2>
                                    {section.help && <p className="text-muted-foreground mt-1 text-sm">{section.help}</p>}
                                    <div className="mt-5 space-y-5">
                                        {section.fields.map((field) => (
                                            <ContentFieldInput
                                                key={field.key}
                                                field={field}
                                                value={form.data.values[section.key]?.[field.key] ?? emptyValue(field)}
                                                original={defaults[section.key]?.[field.key]}
                                                errorKey={`values.${section.key}.${field.key}`}
                                                errors={errors}
                                                onChange={(value) => setField(section.key, field.key, value)}
                                            />
                                        ))}
                                    </div>
                                </Card>
                            ))}
                        </div>
                    </div>
                </div>
            </AppLayout>
        </SiteUrlContext.Provider>
    );
}
