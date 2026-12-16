import { useConfirm } from '@/components/buffalobuilt/confirm-dialog';
import InputError from '@/components/input-error';
import { PhotoCompare } from '@/components/projects/photo-compare';
import { PhotoUploadDialog } from '@/components/projects/photo-upload-dialog';
import { ProjectHeader } from '@/components/projects/project-tabs';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import AppLayout from '@/layouts/app-layout';
import { formatDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { type BreadcrumbItem } from '@/types';
import { type PhotoStage, type ProjectHeaderInfo, type ProjectPhoto, STAGE_LABEL } from '@/types/projects';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Camera, ChevronLeft, ChevronRight, Columns2, NotebookPen, Star, Trash2, Upload, X } from 'lucide-react';
import { type FormEventHandler, useCallback, useEffect, useMemo, useState } from 'react';

interface PageProps {
    project: ProjectHeaderInfo;
    photos: ProjectPhoto[];
    coverPhotoId: number | null;
    stages: PhotoStage[];
    canSetCover: boolean;
}

type Filter = 'all' | PhotoStage;

export default function ProjectPhotos({ project, photos, coverPhotoId, stages, canSetCover }: PageProps) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Projects', href: route('projects.index') },
        { title: project.name, href: route('projects.show', project.id) },
        { title: 'Photos', href: route('projects.photos', project.id) },
    ];

    const [filter, setFilter] = useState<Filter>('all');
    const [uploadStage, setUploadStage] = useState<PhotoStage | null>(null);
    const [comparing, setComparing] = useState(false);
    const [viewingId, setViewingId] = useState<number | null>(null);
    const [confirm, confirmDialog] = useConfirm();

    const byStage = useMemo(() => {
        const groups: Record<PhotoStage, ProjectPhoto[]> = { before: [], during: [], after: [] };
        for (const p of photos) groups[p.stage].push(p);
        return groups;
    }, [photos]);

    const shownStages = useMemo(() => (filter === 'all' ? stages : [filter]), [filter, stages]);
    // Lightbox order follows the sections on screen.
    const ordered = useMemo(() => shownStages.flatMap((s) => byStage[s]), [shownStages, byStage]);
    const viewingIndex = viewingId === null ? -1 : ordered.findIndex((p) => p.id === viewingId);
    const current = viewingIndex >= 0 ? ordered[viewingIndex] : null;

    const close = useCallback(() => setViewingId(null), []);
    const step = useCallback(
        (delta: number) => {
            if (viewingIndex < 0 || ordered.length === 0) return;
            setViewingId(ordered[(viewingIndex + delta + ordered.length) % ordered.length].id);
        },
        [viewingIndex, ordered],
    );

    useEffect(() => {
        if (!current) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowLeft') step(-1);
            if (e.key === 'ArrowRight') step(1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [current, close, step]);

    const retag = (photo: ProjectPhoto, stage: PhotoStage) => {
        if (stage === photo.stage) return;
        router.patch(route('daily-logs.photos.update', photo.id), { stage }, { preserveScroll: true, preserveState: true });
    };

    const setCover = (photo: ProjectPhoto | null) => {
        router.patch(route('projects.cover', project.id), { photo_id: photo?.id ?? null }, { preserveScroll: true, preserveState: true });
    };

    const removePhoto = async (photo: ProjectPhoto) => {
        const ok = await confirm({
            title: 'Delete photo?',
            description: photo.log_id
                ? 'The photo is removed from this project and from its daily log. This cannot be undone.'
                : 'The photo is removed from this project. This cannot be undone.',
            confirmLabel: 'Delete',
            destructive: true,
        });
        if (ok) {
            close();
            router.delete(route('daily-logs.photos.destroy', photo.id), { preserveScroll: true });
        }
    };

    const canCompare = byStage.before.length > 0 && byStage.after.length > 0;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Photos — ${project.name}`} />
            {confirmDialog}

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                <ProjectHeader
                    project={project}
                    active="photos"
                    actions={
                        <Button className="gap-2" onClick={() => setUploadStage(filter === 'all' ? 'during' : filter)}>
                            <Upload className="h-4 w-4" />
                            Add photos
                        </Button>
                    }
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="bg-muted inline-flex rounded-lg p-1" role="tablist" aria-label="Photo stage">
                        {(['all', ...stages] as Filter[]).map((f) => (
                            <button
                                key={f}
                                type="button"
                                role="tab"
                                aria-selected={filter === f}
                                onClick={() => setFilter(f)}
                                className={cn(
                                    'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                                    filter === f ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {f === 'all' ? 'All' : STAGE_LABEL[f]}
                                <span className="text-muted-foreground ml-1.5 tabular-nums">{f === 'all' ? photos.length : byStage[f].length}</span>
                            </button>
                        ))}
                    </div>
                    <Button
                        variant={comparing ? 'secondary' : 'outline'}
                        className="gap-2"
                        disabled={!canCompare}
                        title={canCompare ? undefined : 'Add at least one Before and one After photo to compare'}
                        onClick={() => setComparing((c) => !c)}
                    >
                        <Columns2 className="h-4 w-4" />
                        {comparing ? 'Hide comparison' : 'Compare before & after'}
                    </Button>
                </div>

                {comparing && canCompare && <PhotoCompare before={byStage.before} after={byStage.after} />}

                {photos.length === 0 ? (
                    <Card className="text-muted-foreground flex flex-col items-center gap-3 p-10 text-center text-sm">
                        <Camera className="h-8 w-8 opacity-40" />
                        <p>No photos yet. Start with Before photos of the site as it is today.</p>
                        <Button className="gap-2" onClick={() => setUploadStage('before')}>
                            <Upload className="h-4 w-4" />
                            Add before photos
                        </Button>
                    </Card>
                ) : (
                    shownStages.map((stage) => (
                        <section key={stage} className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-sm font-semibold">
                                    {STAGE_LABEL[stage]}
                                    <span className="text-muted-foreground ml-2 font-normal">
                                        {byStage[stage].length} {byStage[stage].length === 1 ? 'photo' : 'photos'}
                                    </span>
                                </h2>
                                <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setUploadStage(stage)}>
                                    <Upload className="h-3.5 w-3.5" />
                                    Add {STAGE_LABEL[stage].toLowerCase()}
                                </Button>
                            </div>
                            {byStage[stage].length === 0 ? (
                                <p className="text-muted-foreground rounded-md border border-dashed p-4 text-center text-sm">
                                    No {STAGE_LABEL[stage].toLowerCase()} photos yet.
                                </p>
                            ) : (
                                <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
                                    {byStage[stage].map((photo) => (
                                        <button
                                            key={photo.id}
                                            type="button"
                                            onClick={() => setViewingId(photo.id)}
                                            className="focus-visible:ring-ring group relative aspect-square overflow-hidden rounded-md border focus-visible:ring-2 focus-visible:outline-none"
                                            title={`${formatDay(photo.taken_on)}${photo.uploader ? ` · ${photo.uploader}` : ''}`}
                                        >
                                            <img
                                                src={photo.thumb_url}
                                                alt={photo.caption ?? photo.original_name}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                                            />
                                            {photo.id === coverPhotoId && (
                                                <span className="absolute top-1.5 left-1.5 flex items-center gap-1 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-medium text-white">
                                                    <Star className="h-3 w-3 fill-current" />
                                                    Cover
                                                </span>
                                            )}
                                            {photo.caption && (
                                                <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-0.5 text-left text-[11px] text-white">
                                                    {photo.caption}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </section>
                    ))
                )}
            </div>

            <PhotoUploadDialog projectId={project.id} stage={uploadStage} stages={stages} onClose={() => setUploadStage(null)} />

            {current && (
                <div
                    className="fixed inset-0 z-50 flex flex-col bg-black/90"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Photo viewer"
                    onClick={close}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 text-white" onClick={(e) => e.stopPropagation()}>
                        <p className="min-w-0 truncate text-sm">
                            {formatDay(current.taken_on)}
                            {current.uploader ? ` · ${current.uploader}` : ''}
                            <span className="ml-2 opacity-60">
                                {viewingIndex + 1} / {ordered.length}
                            </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-1">
                            {current.can_edit ? (
                                <div className="flex rounded-md bg-white/10 p-0.5" role="group" aria-label="Stage">
                                    {stages.map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => retag(current, s)}
                                            aria-pressed={current.stage === s}
                                            className={cn(
                                                'rounded px-2.5 py-1 text-xs font-medium',
                                                current.stage === s ? 'bg-white text-black' : 'text-white hover:bg-white/15',
                                            )}
                                        >
                                            {STAGE_LABEL[s]}
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <span className="rounded bg-white/10 px-2.5 py-1 text-xs">{STAGE_LABEL[current.stage]}</span>
                            )}
                            {canSetCover && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 text-white hover:bg-white/15 hover:text-white"
                                    onClick={() => setCover(current.id === coverPhotoId ? null : current)}
                                >
                                    <Star className={cn('h-4 w-4', current.id === coverPhotoId && 'fill-current')} />
                                    {current.id === coverPhotoId ? 'Cover photo' : 'Set as cover'}
                                </Button>
                            )}
                            {current.log_id && (
                                <Button variant="ghost" size="sm" className="gap-1.5 text-white hover:bg-white/15 hover:text-white" asChild>
                                    <Link href={route('projects.daily-logs', project.id)}>
                                        <NotebookPen className="h-4 w-4" />
                                        From a log
                                    </Link>
                                </Button>
                            )}
                            {current.can_edit && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="gap-1.5 text-white hover:bg-white/15 hover:text-white"
                                    onClick={() => removePhoto(current)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                    Delete
                                </Button>
                            )}
                            <Button
                                variant="ghost"
                                size="icon"
                                className="text-white hover:bg-white/15 hover:text-white"
                                aria-label="Close"
                                onClick={close}
                            >
                                <X className="h-5 w-5" />
                            </Button>
                        </div>
                    </div>

                    <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
                        {ordered.length > 1 && (
                            <button
                                type="button"
                                className="absolute left-3 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/25"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    step(-1);
                                }}
                                aria-label="Previous photo"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                        )}
                        <img
                            src={current.full_url}
                            alt={current.caption ?? current.original_name}
                            className="max-h-full max-w-full rounded object-contain"
                            onClick={(e) => e.stopPropagation()}
                        />
                        {ordered.length > 1 && (
                            <button
                                type="button"
                                className="absolute right-3 z-10 rounded-full bg-white/10 p-2 text-white hover:bg-white/25"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    step(1);
                                }}
                                aria-label="Next photo"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        )}
                    </div>

                    <div className="flex justify-center p-3 pt-0" onClick={(e) => e.stopPropagation()}>
                        {current.can_edit ? (
                            <CaptionForm key={current.id} photo={current} />
                        ) : (
                            current.caption && <p className="text-sm text-white/90">{current.caption}</p>
                        )}
                    </div>
                </div>
            )}
        </AppLayout>
    );
}

function CaptionForm({ photo }: { photo: ProjectPhoto }) {
    const form = useForm({ caption: photo.caption ?? '' });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        form.patch(route('daily-logs.photos.update', photo.id), { preserveScroll: true, preserveState: true, onSuccess: () => form.setDefaults() });
    };

    return (
        <form onSubmit={submit} className="flex w-full max-w-xl items-start gap-2">
            <div className="flex-1">
                <Input
                    value={form.data.caption}
                    onChange={(e) => form.setData('caption', e.target.value)}
                    placeholder="Add a caption, e.g. Kitchen, north wall"
                    maxLength={255}
                    aria-label="Caption"
                    className="border-white/20 bg-white/10 text-white placeholder:text-white/50"
                />
                <InputError message={form.errors.caption} />
            </div>
            <Button type="submit" variant="secondary" disabled={form.processing || !form.isDirty}>
                Save
            </Button>
        </form>
    );
}
