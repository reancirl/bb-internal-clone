import { Pagination } from '@/components/buffalobuilt/pagination';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { formatShortDay } from '@/lib/dates';
import { type BreadcrumbItem } from '@/types';
import { type Paginated } from '@/types/directory';
import { type ProjectListItem, type ProjectStatus, STATUS_VARIANT } from '@/types/projects';
import { Head, Link, useForm } from '@inertiajs/react';
import { Camera, FolderKanban, NotebookPen, Plus } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

interface PageProps {
    projects: Paginated<ProjectListItem>;
    filters: { per_page: number };
    statuses: ProjectStatus[];
    isAdmin: boolean;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Projects', href: '/projects' },
];

type ProjectForm = {
    name: string;
    client_name: string;
    address: string;
    status: ProjectStatus;
};

const emptyForm: ProjectForm = { name: '', client_name: '', address: '', status: 'lead' };

export default function ProjectsIndex({ projects, filters, statuses, isAdmin }: PageProps) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const form = useForm<ProjectForm>(emptyForm);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        form.post(route('projects.store'), { onSuccess: () => setDialogOpen(false) });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Projects" />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h1 className="text-foreground text-2xl font-semibold">Projects</h1>
                        <p className="text-muted-foreground text-sm">Every job with its photos, daily logs, tasks and estimate.</p>
                    </div>
                    {isAdmin && (
                        <Button
                            onClick={() => {
                                form.setData(emptyForm);
                                form.clearErrors();
                                setDialogOpen(true);
                            }}
                            className="gap-2"
                        >
                            <Plus className="h-4 w-4" />
                            New project
                        </Button>
                    )}
                </div>

                {projects.data.length === 0 ? (
                    <Card className="text-muted-foreground p-10 text-center text-sm">No projects yet.</Card>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {projects.data.map((p) => (
                            <Link
                                key={p.id}
                                href={route('projects.show', p.id)}
                                className="group bg-card focus-visible:ring-ring overflow-hidden rounded-xl border shadow-xs transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:outline-none"
                            >
                                <div className="bg-muted/50 relative aspect-[16/10] overflow-hidden">
                                    {p.cover_thumb_url ? (
                                        <img
                                            src={p.cover_thumb_url}
                                            alt=""
                                            loading="lazy"
                                            className="h-full w-full object-cover transition-transform group-hover:scale-[1.03]"
                                        />
                                    ) : (
                                        <span className="text-muted-foreground/50 flex h-full w-full items-center justify-center">
                                            <Camera className="h-8 w-8" />
                                        </span>
                                    )}
                                    <Badge variant={STATUS_VARIANT[p.status]} className="absolute top-2 left-2 capitalize shadow-sm">
                                        {p.status}
                                    </Badge>
                                </div>
                                <div className="space-y-1 p-4">
                                    <p className="group-hover:text-primary truncate font-semibold">{p.name}</p>
                                    <p className="text-muted-foreground truncate text-sm">
                                        {p.client_name ?? 'No client'}
                                        {p.address ? ` · ${p.address}` : ''}
                                    </p>
                                    <p className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs">
                                        <span className="flex items-center gap-1">
                                            <NotebookPen className="h-3.5 w-3.5" />
                                            {p.latest_log_date ? `Last log ${formatShortDay(p.latest_log_date)}` : 'No logs yet'}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Camera className="h-3.5 w-3.5" />
                                            {p.photos_count} {p.photos_count === 1 ? 'photo' : 'photos'}
                                        </span>
                                        {p.lines_count > 0 && (
                                            <span className="tabular-nums">
                                                Ordered {p.ordered_count}/{p.lines_count}
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}

                <Pagination paginator={projects} routeName="projects.index" params={filters} propKey="projects" />

                {projects.total === 0 && (
                    <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                        <FolderKanban className="h-3.5 w-3.5" />
                        Create a project to start a takeoff.
                    </p>
                )}
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>New project</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="p-name">Name</Label>
                            <Input id="p-name" value={form.data.name} onChange={(e) => form.setData('name', e.target.value)} />
                            <InputError message={form.errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="p-client">Client</Label>
                            <Input id="p-client" value={form.data.client_name} onChange={(e) => form.setData('client_name', e.target.value)} />
                            <InputError message={form.errors.client_name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="p-address">Address</Label>
                            <Input id="p-address" value={form.data.address} onChange={(e) => form.setData('address', e.target.value)} />
                            <InputError message={form.errors.address} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="p-status">Status</Label>
                            <Select value={form.data.status} onValueChange={(v) => form.setData('status', v as ProjectStatus)}>
                                <SelectTrigger id="p-status" className="capitalize">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {statuses.map((s) => (
                                        <SelectItem key={s} value={s} className="capitalize">
                                            {s}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={form.errors.status} />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Create
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
