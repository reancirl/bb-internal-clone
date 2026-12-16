import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { todayISO } from '@/lib/dates';
import { type LogEntry, type ProjectOption } from '@/types/daily-logs';
import { router, useForm } from '@inertiajs/react';
import { ImagePlus, X } from 'lucide-react';
import { type FormEventHandler, useEffect, useState } from 'react';

const MAX_PHOTOS = 10;
const NO_WEATHER = 'none';

type LogForm = {
    project_id: string;
    log_date: string;
    notes: string;
    weather: string;
    temperature_f: string;
    crew_present: string;
    issues: string;
    photos: File[];
};

const blank = (projectId: number | null): LogForm => ({
    project_id: projectId?.toString() ?? '',
    log_date: todayISO(),
    notes: '',
    weather: NO_WEATHER,
    temperature_f: '',
    crew_present: '',
    issues: '',
    photos: [],
});

/**
 * Add or edit a daily log. A new log holds its photos locally and sends them
 * with the log; an existing log uploads and removes photos at once.
 *
 * Pass `projects` to let the user pick the project; leave it out (and pass
 * `defaultProjectId`) when the log is written from inside a project.
 */
export function LogFormModal({
    state,
    projects,
    defaultProjectId,
    weatherOptions,
    onClose,
}: {
    state: 'new' | LogEntry | null;
    projects?: ProjectOption[];
    defaultProjectId: number | null;
    weatherOptions: string[];
    onClose: () => void;
}) {
    const isEdit = state !== null && state !== 'new';
    const form = useForm<LogForm>(blank(defaultProjectId));
    const [uploading, setUploading] = useState(false);

    // Reset when a different log (or a new one) is opened, not when the open
    // log's photos refresh, so typed changes survive a photo upload.
    const openKey = state === null ? null : state === 'new' ? 'new' : state.id;
    useEffect(() => {
        form.clearErrors();
        if (state === 'new') {
            form.setData(blank(defaultProjectId));
        } else if (state) {
            form.setData({
                project_id: state.project_id.toString(),
                log_date: state.log_date,
                notes: state.notes,
                weather: state.weather ?? NO_WEATHER,
                temperature_f: state.temperature_f?.toString() ?? '',
                crew_present: state.crew_present ?? '',
                issues: state.issues ?? '',
                photos: [],
            });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openKey, defaultProjectId]);

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        if (!form.data.notes.trim() || (!isEdit && !form.data.project_id)) return;

        form.transform((d) => ({
            log_date: d.log_date,
            notes: d.notes.trim(),
            weather: d.weather !== NO_WEATHER ? d.weather : null,
            temperature_f: d.temperature_f.trim() !== '' ? parseInt(d.temperature_f) : null,
            crew_present: d.crew_present.trim() || null,
            issues: d.issues.trim() || null,
            ...(isEdit ? {} : { project_id: parseInt(d.project_id), photos: d.photos }),
        }));

        const options = { preserveScroll: true, onSuccess: onClose };
        if (isEdit) {
            form.put(route('daily-logs.update', state.id), options);
        } else {
            form.post(route('daily-logs.store'), options);
        }
    };

    const photoCount = isEdit ? state.photos.length : form.data.photos.length;

    const addFiles = (list: FileList | null) => {
        if (!list) return;
        const files = Array.from(list).slice(0, Math.max(0, MAX_PHOTOS - photoCount));
        if (files.length === 0) return;

        if (isEdit) {
            router.post(
                route('daily-logs.photos.store', state.id),
                { photos: files },
                {
                    preserveScroll: true,
                    forceFormData: true,
                    onStart: () => setUploading(true),
                    onFinish: () => setUploading(false),
                },
            );
        } else {
            form.setData('photos', [...form.data.photos, ...files]);
        }
    };

    const errors = form.errors as Record<string, string | undefined>;
    const busy = form.processing || uploading;

    return (
        <Dialog open={state !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>{isEdit ? 'Edit Daily Log' : 'New Daily Log'}</DialogTitle>
                    <DialogDescription>
                        {isEdit ? 'Update this site log.' : 'What happened on site today? Notes are the only required field.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4 py-2">
                    <div className="grid grid-cols-2 gap-4">
                        {projects ? (
                            <div className="space-y-2">
                                <Label htmlFor="log_project">Project *</Label>
                                <Select value={form.data.project_id} onValueChange={(v) => form.setData('project_id', v)} disabled={isEdit}>
                                    <SelectTrigger id="log_project">
                                        <SelectValue placeholder="Select project" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {projects.map((p) => (
                                            <SelectItem key={p.id} value={p.id.toString()}>
                                                {p.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.project_id} />
                            </div>
                        ) : (
                            <InputError message={errors.project_id} className="col-span-2" />
                        )}
                        <div className="space-y-2">
                            <Label htmlFor="log_date">Date *</Label>
                            <Input id="log_date" type="date" value={form.data.log_date} onChange={(e) => form.setData('log_date', e.target.value)} />
                            <InputError message={errors.log_date} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="log_notes">Work completed / progress *</Label>
                        <Textarea
                            id="log_notes"
                            placeholder="e.g. Finished framing west elevation. Truss delivery arrived at 10am, staged on north side."
                            rows={4}
                            value={form.data.notes}
                            onChange={(e) => form.setData('notes', e.target.value)}
                            autoFocus
                        />
                        <InputError message={errors.notes} />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="log_weather">Weather</Label>
                            <Select value={form.data.weather} onValueChange={(v) => form.setData('weather', v)}>
                                <SelectTrigger id="log_weather">
                                    <SelectValue placeholder="—" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_WEATHER}>Not recorded</SelectItem>
                                    {weatherOptions.map((w) => (
                                        <SelectItem key={w} value={w}>
                                            {w}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="log_temp">Temperature (°F)</Label>
                            <Input
                                id="log_temp"
                                type="number"
                                min="-60"
                                max="130"
                                placeholder="e.g. 78"
                                value={form.data.temperature_f}
                                onChange={(e) => form.setData('temperature_f', e.target.value)}
                            />
                            <InputError message={errors.temperature_f} />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="log_crew">Crew on site</Label>
                        <Input
                            id="log_crew"
                            placeholder="e.g. Wyatt, Matt, Joe + concrete sub (3)"
                            value={form.data.crew_present}
                            onChange={(e) => form.setData('crew_present', e.target.value)}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="log_issues">Issues / delays</Label>
                        <Textarea
                            id="log_issues"
                            placeholder="e.g. Windows backordered — reschedule install. Rain stopped exterior work at 2pm."
                            rows={2}
                            value={form.data.issues}
                            onChange={(e) => form.setData('issues', e.target.value)}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="log_photos">
                            Photos ({photoCount}/{MAX_PHOTOS})
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            {/* Existing photos (edit mode): removing is immediate */}
                            {isEdit &&
                                state.photos.map((photo) => (
                                    <div key={photo.id} className="relative">
                                        <img
                                            src={route('daily-logs.photos.thumb', photo.id)}
                                            alt="Jobsite photo"
                                            className="h-20 w-20 rounded-md border object-cover"
                                        />
                                        <button
                                            type="button"
                                            aria-label="Remove photo"
                                            className="bg-destructive text-destructive-foreground absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow"
                                            onClick={() => router.delete(route('daily-logs.photos.destroy', photo.id), { preserveScroll: true })}
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                ))}

                            {/* Pending photos (new mode): local previews, removable before save */}
                            {!isEdit &&
                                form.data.photos.map((file, i) => (
                                    <div key={`${file.name}-${i}`} className="relative">
                                        <img
                                            src={URL.createObjectURL(file)}
                                            alt={file.name}
                                            className="h-20 w-20 rounded-md border object-cover"
                                            onLoad={(e) => URL.revokeObjectURL((e.target as HTMLImageElement).src)}
                                        />
                                        <button
                                            type="button"
                                            aria-label="Remove photo"
                                            className="bg-destructive text-destructive-foreground absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow"
                                            onClick={() =>
                                                form.setData(
                                                    'photos',
                                                    form.data.photos.filter((_, j) => j !== i),
                                                )
                                            }
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                ))}

                            {photoCount < MAX_PHOTOS && (
                                <label
                                    htmlFor="log_photos"
                                    className="border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs transition-colors"
                                >
                                    <ImagePlus className="h-5 w-5" />
                                    Add
                                </label>
                            )}
                        </div>
                        <input
                            id="log_photos"
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                                addFiles(e.target.files);
                                e.target.value = '';
                            }}
                        />
                        <InputError message={errors.photos ?? errors['photos.0']} />
                        <p className="text-muted-foreground text-xs">
                            JPEG, PNG, or WebP up to 15MB each, resized automatically. Log photos are filed as "During" on the project's Photos tab.
                        </p>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={busy || !form.data.notes.trim() || (!isEdit && !form.data.project_id)}>
                            {busy ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Log'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
