import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import { CmsHistory } from '@/components/cms/history';
import { GalleryField } from '@/components/home-models/gallery-field';
import InputError from '@/components/input-error';
import { SiteUrlContext } from '@/components/site-pages/blocks';
import { ImageField } from '@/components/site-pages/image-field';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { slugify, type HomeModelFormData, type HomeModelRecord } from '@/types/home-models';
import { Head, router, useForm } from '@inertiajs/react';
import { type FormEvent, type ReactNode } from 'react';

interface PageProps {
    model: HomeModelRecord | null;
    collections: string[];
    siteUrl: string | null;
}

const blank: HomeModelFormData = {
    name: '',
    slug: '',
    collection: '',
    sqft: '',
    beds: '',
    baths: '',
    garage: '',
    price_from: '',
    description: '',
    features: [],
    image: null,
    floor_plan: null,
    gallery: [],
    built_label: '',
    hidden: false,
};

const toForm = (model: HomeModelRecord): HomeModelFormData => ({
    version: model.version,
    name: model.name,
    slug: model.slug,
    collection: model.collection ?? '',
    sqft: model.sqft,
    beds: model.beds ?? '',
    baths: model.baths ?? '',
    garage: model.garage ?? '',
    price_from: model.price_from ?? '',
    description: model.description ?? '',
    features: model.features,
    image: model.image,
    floor_plan: model.floor_plan,
    gallery: model.gallery,
    built_label: model.built_label ?? '',
    hidden: model.hidden,
});

/** A number box: empty stays empty (no value), anything else becomes a number. */
const num = (value: string): number | '' => (value.trim() === '' ? '' : Number(value));

export default function HomeModelEdit({ model, collections, siteUrl }: PageProps) {
    const form = useForm<HomeModelFormData>(model ? toForm(model) : blank);
    const [confirm, confirmDialog] = useConfirm();
    const { data, setData, errors } = form;
    const accepted = (next: { props: Record<string, unknown> }) => {
        const saved = next.props.model as HomeModelRecord;
        form.setData(toForm(saved));
        form.setDefaults(toForm(saved));
    };
    const submitReview = () => {
        if (model && !errors.version) form.post(route('admin.home-models.submit', model.id), { preserveScroll: true, onSuccess: accepted });
    };
    const publishModel = async () => {
        if (
            model &&
            !errors.version &&
            (await confirm({
                title: 'Approve and publish this model?',
                description: 'The saved review version will replace the model on the website. Check the content below before approving.',
                confirmLabel: 'Approve and publish',
            }))
        )
            router.post(route('admin.home-models.publish', model.id), { version: form.data.version }, { preserveScroll: true, onSuccess: accepted });
    };

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Admin Dashboard', href: route('admin.dashboard') },
        { title: 'Home Models', href: route('admin.home-models.index') },
        { title: model ? model.name : 'New model', href: model ? route('admin.home-models.edit', model.id) : route('admin.home-models.create') },
    ];

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (errors.version) return;
        if (model && data.slug !== model.slug) {
            const ok = await confirm({
                title: 'Change the web address?',
                description:
                    'The published address will redirect after approval and publication. Changes to draft-only addresses do not create redirects.',
                confirmLabel: 'Change address',
            });
            if (!ok) return;
        }
        if (model) form.put(route('admin.home-models.update', model.id), { preserveScroll: true, onSuccess: accepted });
        else form.post(route('admin.home-models.store'));
    };

    const destroy = async () => {
        if (!model) return;
        const ok = await confirm({
            title: `Delete ${model.name}?`,
            description: 'The website stops listing it and its page goes away. This cannot be undone.',
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) router.delete(route('admin.home-models.destroy', model.id));
    };

    const errorList = errors as Record<string, string | undefined>;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={model ? model.name : 'New home model'} />
            {confirmDialog}
            <SiteUrlContext.Provider value={siteUrl}>
                <form onSubmit={submit} className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h1 className="text-foreground text-2xl font-semibold">{model ? model.name : 'New home model'}</h1>
                            <p className="text-muted-foreground text-sm">
                                Save a private draft, submit it for review, then approve and publish. Any admin may review and publish.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            {model && (
                                <Button type="button" variant="outline" disabled={form.processing} onClick={submitReview}>
                                    Submit for review
                                </Button>
                            )}
                            {model?.state === 'review' && (
                                <Button type="button" disabled={form.isDirty || form.processing} onClick={publishModel}>
                                    Approve and publish
                                </Button>
                            )}
                            {model && (
                                <Button type="button" variant="outline" onClick={destroy}>
                                    Delete
                                </Button>
                            )}
                            <Button type="submit" disabled={form.processing || (model !== null && !form.isDirty)}>
                                {model ? 'Save draft' : 'Add draft'}
                            </Button>
                        </div>
                    </div>
                    {model && (
                        <div className="space-y-3">
                            <p className="text-muted-foreground text-sm">
                                {model.state === 'review' ? 'Awaiting admin review' : model.state === 'published' ? 'Published' : 'Private draft'} ·{' '}
                                {model.is_published ? 'The previous published version is still on the website.' : 'Not published on the website.'}
                            </p>
                            <CmsHistory type="model" id={model.id} version={form.data.version!} />
                            {model.is_published && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={async () => {
                                        if (
                                            await confirm({
                                                title: 'Unpublish this model?',
                                                description: 'Its public pages and listings will be removed; the record stays in the admin.',
                                                confirmLabel: 'Unpublish',
                                            })
                                        )
                                            router.post(
                                                route('admin.home-models.unpublish', model.id),
                                                { version: form.data.version },
                                                { onSuccess: accepted },
                                            );
                                    }}
                                >
                                    Unpublish model
                                </Button>
                            )}
                        </div>
                    )}
                    {(errorList.version || errorList.review || errorList.revision) && (
                        <p role="alert" className="text-destructive">
                            {errorList.version ?? errorList.review ?? errorList.revision}
                        </p>
                    )}

                    <Section title="Basics">
                        {errors.version && model && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => router.get(route('admin.home-models.edit', model.id), {}, { preserveState: false })}
                            >
                                Reload latest model (discard unsaved changes)
                            </Button>
                        )}
                        <div className="grid gap-4 md:grid-cols-2">
                            <Field id="name" label="Name" error={errors.name}>
                                <Input
                                    id="name"
                                    value={data.name}
                                    maxLength={100}
                                    onChange={(e) => {
                                        const name = e.target.value;
                                        form.setData((d) => ({ ...d, name, slug: model || d.slug !== slugify(d.name) ? d.slug : slugify(name) }));
                                    }}
                                />
                            </Field>
                            <Field id="slug" label="Web address" error={errors.slug} help={`/projects/by-model/${data.slug || '…'}`}>
                                <Input id="slug" value={data.slug} maxLength={100} onChange={(e) => setData('slug', e.target.value)} />
                            </Field>
                            <Field id="collection" label="Collection" error={errors.collection} help="Such as The Cabins or The Lodges.">
                                <Input
                                    id="collection"
                                    list="collections"
                                    value={data.collection}
                                    maxLength={60}
                                    onChange={(e) => setData('collection', e.target.value)}
                                />
                                <datalist id="collections">
                                    {collections.map((c) => (
                                        <option key={c} value={c} />
                                    ))}
                                </datalist>
                            </Field>
                            <Field id="price_from" label="Starting price ($)" error={errors.price_from} help="Leave empty to show no price.">
                                <Input
                                    id="price_from"
                                    type="number"
                                    min={0}
                                    step={1000}
                                    value={data.price_from}
                                    onChange={(e) => setData('price_from', num(e.target.value))}
                                />
                            </Field>
                        </div>
                        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                            <Field id="sqft" label="Square feet" error={errors.sqft}>
                                <Input id="sqft" type="number" min={100} value={data.sqft} onChange={(e) => setData('sqft', num(e.target.value))} />
                            </Field>
                            <Field id="beds" label="Bedrooms" error={errors.beds}>
                                <Input id="beds" type="number" min={0} value={data.beds} onChange={(e) => setData('beds', num(e.target.value))} />
                            </Field>
                            <Field id="baths" label="Bathrooms" error={errors.baths}>
                                <Input id="baths" type="number" min={0} value={data.baths} onChange={(e) => setData('baths', num(e.target.value))} />
                            </Field>
                            <Field id="garage" label="Garage (cars)" error={errors.garage}>
                                <Input
                                    id="garage"
                                    type="number"
                                    min={0}
                                    value={data.garage}
                                    onChange={(e) => setData('garage', num(e.target.value))}
                                />
                            </Field>
                        </div>
                        <label className="flex items-start gap-2 text-sm">
                            <Checkbox checked={data.hidden} onCheckedChange={(v) => setData('hidden', v === true)} className="mt-0.5" />
                            <span>
                                Hidden
                                <span className="text-muted-foreground block text-xs">
                                    Left out of lists, counts and the starting price; its own page stays reachable by link.
                                </span>
                            </span>
                        </label>
                    </Section>

                    <Section title="Description">
                        <Field id="description" label="Short description" error={errors.description}>
                            <Textarea
                                id="description"
                                rows={3}
                                maxLength={1500}
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                        </Field>
                        <Field id="features" label="Features" error={errors.features} help="One per line.">
                            <Textarea
                                id="features"
                                rows={Math.max(4, data.features.length + 1)}
                                value={data.features.join('\n')}
                                onChange={(e) => setData('features', e.target.value.split('\n'))}
                            />
                        </Field>
                        <Field id="built_label" label="Built label" error={errors.built_label} help="Optional, such as “Built at Lot 12”.">
                            <Input
                                id="built_label"
                                value={data.built_label}
                                maxLength={100}
                                onChange={(e) => setData('built_label', e.target.value)}
                            />
                        </Field>
                    </Section>

                    <Section title="Photos">
                        <div className="grid gap-6 md:grid-cols-2">
                            <div className="space-y-2">
                                <Label>Main photo</Label>
                                <ImageField value={data.image} onChange={(v) => setData('image', v)} />
                                <InputError message={errors.image} />
                            </div>
                            <div className="space-y-2">
                                <Label>Floor plan</Label>
                                <ImageField value={data.floor_plan} onChange={(v) => setData('floor_plan', v)} />
                                <InputError message={errors.floor_plan} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Gallery</Label>
                            <GalleryField value={data.gallery} onChange={(v) => setData('gallery', v)} errors={errorList} />
                            <InputError message={errors.gallery} />
                        </div>
                    </Section>
                </form>
            </SiteUrlContext.Provider>
        </AppLayout>
    );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Card className="space-y-4 p-5">
            <h2 className="font-semibold">{title}</h2>
            {children}
        </Card>
    );
}

function Field({ id, label, error, help, children }: { id: string; label: string; error?: string; help?: string; children: ReactNode }) {
    return (
        <div className="grid content-start gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {help && <p className="text-muted-foreground text-xs">{help}</p>}
            <InputError message={error} />
        </div>
    );
}
