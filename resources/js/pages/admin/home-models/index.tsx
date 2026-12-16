import { LotsCard } from '@/components/home-models/lots-card';
import { SiteUrlContext, useSiteImageUrl } from '@/components/site-pages/blocks';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { formatCents } from '@/lib/money';
import { type BreadcrumbItem } from '@/types';
import type { CornerstoneLots, HomeModelListItem } from '@/types/home-models';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Home, Plus } from 'lucide-react';

interface PageProps {
    models: HomeModelListItem[];
    lots: CornerstoneLots;
    siteUrl: string | null;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin Dashboard', href: route('admin.dashboard') },
    { title: 'Home Models', href: route('admin.home-models.index') },
];

export default function HomeModelsIndex({ models, lots, siteUrl }: PageProps) {
    const move = (model: HomeModelListItem, direction: 'up' | 'down') =>
        router.post(route('admin.home-models.move', model.id), { direction }, { preserveScroll: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Home Models" />
            <SiteUrlContext.Provider value={siteUrl}>
                <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h1 className="text-foreground text-2xl font-semibold">Home Models</h1>
                            <p className="text-muted-foreground max-w-2xl text-sm">
                                Model changes stay in drafts until an admin reviews and publishes them. Hidden published models keep their own page
                                but are left out of lists, counts and the starting price.
                            </p>
                        </div>
                        <Button asChild className="gap-2">
                            <Link href={route('admin.home-models.create')}>
                                <Plus className="h-4 w-4" />
                                New model
                            </Link>
                        </Button>
                    </div>

                    <LotsCard lots={lots} />

                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[44rem] text-sm">
                                <thead className="bg-muted/50">
                                    <tr className="text-muted-foreground text-left text-xs font-semibold tracking-wider uppercase">
                                        <th className="px-4 py-3">Order</th>
                                        <th className="px-4 py-3">Model</th>
                                        <th className="px-4 py-3">Size</th>
                                        <th className="px-4 py-3">Beds · Baths · Garage</th>
                                        <th className="px-4 py-3">From</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-border divide-y">
                                    {models.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="text-muted-foreground px-6 py-12 text-center">
                                                <Home className="mx-auto mb-2 h-6 w-6" />
                                                No home models yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        models.map((model, i) => (
                                            <tr key={model.id} className="hover:bg-muted/30">
                                                <td className="px-4 py-2">
                                                    <div className="flex">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            disabled={i === 0}
                                                            onClick={() => move(model, 'up')}
                                                            aria-label={`Move ${model.name} up`}
                                                        >
                                                            <ArrowUp className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            disabled={i === models.length - 1}
                                                            onClick={() => move(model, 'down')}
                                                            aria-label={`Move ${model.name} down`}
                                                        >
                                                            <ArrowDown className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-2">
                                                    <Link
                                                        href={route('admin.home-models.edit', model.id)}
                                                        className="group flex min-w-0 items-center gap-3"
                                                    >
                                                        <Thumb model={model} />
                                                        <span className="min-w-0">
                                                            <span className="group-hover:text-primary block truncate font-medium group-hover:underline">
                                                                {model.name}
                                                                <Badge variant="outline" className="ml-2">
                                                                    {model.state === 'review'
                                                                        ? 'Awaiting review'
                                                                        : model.state === 'draft'
                                                                          ? 'Draft'
                                                                          : 'Published'}
                                                                </Badge>
                                                            </span>
                                                            <span className="text-muted-foreground block truncate text-xs">
                                                                {model.collection ?? 'No collection'}
                                                                {model.hidden && (
                                                                    <Badge variant="secondary" className="ml-2">
                                                                        Hidden
                                                                    </Badge>
                                                                )}
                                                            </span>
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-2 tabular-nums">{model.sqft.toLocaleString()} sq ft</td>
                                                <td className="text-muted-foreground px-4 py-2 tabular-nums">
                                                    {model.beds ?? '—'} · {model.baths ?? '—'} · {model.garage ?? '—'}
                                                </td>
                                                <td className="px-4 py-2 tabular-nums">
                                                    {model.price_from_cents === null ? '—' : formatCents(model.price_from_cents)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            </SiteUrlContext.Provider>
        </AppLayout>
    );
}

function Thumb({ model }: { model: HomeModelListItem }) {
    const url = useSiteImageUrl(model.image);
    return (
        <span className="bg-muted block h-10 w-14 shrink-0 overflow-hidden rounded">
            {url && <img src={url} alt="" className="h-full w-full object-cover" />}
        </span>
    );
}
