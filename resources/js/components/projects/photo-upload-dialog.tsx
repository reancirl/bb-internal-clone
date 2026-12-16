import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { type PhotoStage, STAGE_LABEL } from '@/types/projects';
import { useForm } from '@inertiajs/react';
import { ImagePlus, X } from 'lucide-react';
import { type FormEventHandler, useEffect } from 'react';

const MAX_PER_UPLOAD = 10;

const STAGE_HINT: Record<PhotoStage, string> = {
    before: 'The site or room as it was before work started.',
    during: 'Progress on site.',
    after: 'The finished work.',
};

/**
 * Upload photos straight to the project, filed under the chosen stage. Open
 * it by passing the stage to start on; `null` closes it.
 */
export function PhotoUploadDialog({
    projectId,
    stage,
    stages,
    onClose,
}: {
    projectId: number;
    stage: PhotoStage | null;
    stages: PhotoStage[];
    onClose: () => void;
}) {
    const form = useForm<{ stage: PhotoStage; photos: File[] }>({ stage: 'during', photos: [] });

    useEffect(() => {
        if (stage) {
            form.setData({ stage, photos: [] });
            form.clearErrors();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stage]);

    const addFiles = (list: FileList | null) => {
        if (!list) return;
        const room = MAX_PER_UPLOAD - form.data.photos.length;
        form.setData('photos', [...form.data.photos, ...Array.from(list).slice(0, Math.max(0, room))]);
    };

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        form.post(route('projects.photos.store', projectId), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    const errors = form.errors as Record<string, string | undefined>;

    return (
        <Dialog open={stage !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>Add photos</DialogTitle>
                    <DialogDescription>Pick the stage, then choose up to {MAX_PER_UPLOAD} photos.</DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-2">
                        <Label>Stage</Label>
                        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Stage">
                            {stages.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    role="radio"
                                    aria-checked={form.data.stage === s}
                                    onClick={() => form.setData('stage', s)}
                                    className={cn(
                                        'rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                                        form.data.stage === s ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
                                    )}
                                >
                                    {STAGE_LABEL[s]}
                                </button>
                            ))}
                        </div>
                        <p className="text-muted-foreground text-xs">{STAGE_HINT[form.data.stage]}</p>
                        <InputError message={errors.stage} />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="project_photos">
                            Photos ({form.data.photos.length}/{MAX_PER_UPLOAD})
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            {form.data.photos.map((file, i) => (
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
                            {form.data.photos.length < MAX_PER_UPLOAD && (
                                <label
                                    htmlFor="project_photos"
                                    className="border-muted-foreground/30 text-muted-foreground hover:border-muted-foreground/60 hover:text-foreground flex h-20 w-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs transition-colors"
                                >
                                    <ImagePlus className="h-5 w-5" />
                                    Choose
                                </label>
                            )}
                        </div>
                        <input
                            id="project_photos"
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
                        <p className="text-muted-foreground text-xs">JPEG, PNG, or WebP up to 15MB each, resized automatically.</p>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing || form.data.photos.length === 0}>
                            {form.processing ? 'Uploading…' : `Upload as ${STAGE_LABEL[form.data.stage]}`}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
