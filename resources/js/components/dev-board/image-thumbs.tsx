import { IMAGE_ACCEPT, type PendingImage } from '@/components/dev-board/image-files';
import { ImageViewer, type ViewerImage } from '@/components/dev-board/image-viewer';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type DevTaskImage } from '@/types/dev-board';
import { ImagePlus, X } from 'lucide-react';
import { useRef, useState } from 'react';

/**
 * A row of square thumbnails. Clicking one opens it full size in a viewer on the same page; images
 * not uploaded yet show their local preview. Each has a remove (×) button; the caller decides
 * whether to confirm.
 */
export function ImageThumbs({
    images = [],
    pending = [],
    onRemoveImage,
    onRemovePending,
    disabled = false,
    size = 'md',
}: {
    images?: DevTaskImage[];
    pending?: PendingImage[];
    onRemoveImage?: (image: DevTaskImage) => void;
    onRemovePending?: (image: PendingImage) => void;
    disabled?: boolean;
    size?: 'sm' | 'md';
}) {
    const [viewing, setViewing] = useState<number | null>(null);
    if (images.length === 0 && pending.length === 0) return null;
    const box = size === 'sm' ? 'size-16' : 'size-20';
    // Saved images first, then previews, in the order shown; the viewer steps through them all.
    const viewerImages: ViewerImage[] = [
        ...images.map((image) => ({ src: image.url, name: image.original_name })),
        ...pending.map((image) => ({ src: image.previewUrl, name: image.file.name + ' (not uploaded yet)' })),
    ];

    return (
        <>
            <ul className="flex flex-wrap gap-2">
                {images.map((image, index) => (
                    <li key={image.id} className={cn('group relative shrink-0', box)}>
                        <button
                            type="button"
                            onClick={() => setViewing(index)}
                            className="bg-muted focus-visible:ring-ring block size-full cursor-zoom-in overflow-hidden rounded-md border focus-visible:ring-2 focus-visible:outline-none"
                            title={image.original_name}
                            aria-label={'View ' + image.original_name}
                        >
                            <img src={image.url} alt={image.original_name} loading="lazy" className="size-full object-cover" />
                        </button>
                        {onRemoveImage && (
                            <RemoveButton label={'Remove ' + image.original_name} disabled={disabled} onClick={() => onRemoveImage(image)} />
                        )}
                    </li>
                ))}
                {pending.map((image, index) => (
                    <li key={image.key} className={cn('relative shrink-0', box)}>
                        <button
                            type="button"
                            onClick={() => setViewing(images.length + index)}
                            className="bg-muted focus-visible:ring-ring block size-full cursor-zoom-in overflow-hidden rounded-md border border-dashed focus-visible:ring-2 focus-visible:outline-none"
                            title={image.file.name + ' (not uploaded yet)'}
                            aria-label={'View ' + image.file.name}
                        >
                            <img src={image.previewUrl} alt={image.file.name} className="size-full object-cover" />
                        </button>
                        {onRemovePending && (
                            <RemoveButton label={'Remove ' + image.file.name} disabled={disabled} onClick={() => onRemovePending(image)} />
                        )}
                    </li>
                ))}
            </ul>
            <ImageViewer
                images={viewerImages}
                index={viewing !== null && viewing < viewerImages.length ? viewing : null}
                onIndexChange={setViewing}
            />
        </>
    );
}

function RemoveButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
    return (
        <button
            type="button"
            aria-label={label}
            title={label}
            disabled={disabled}
            onClick={onClick}
            className="bg-background text-foreground hover:bg-destructive absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border shadow-sm transition-colors hover:text-white disabled:opacity-50"
        >
            <X className="size-3" />
        </button>
    );
}

/** A button that opens the file picker for one or more images. */
export function AddImagesButton({
    label,
    onPick,
    disabled = false,
    size = 'sm',
}: {
    label: string;
    onPick: (files: File[]) => void;
    disabled?: boolean;
    size?: 'sm' | 'default';
}) {
    const input = useRef<HTMLInputElement>(null);

    return (
        <>
            <Button type="button" variant="outline" size={size} disabled={disabled} onClick={() => input.current?.click()}>
                <ImagePlus className="size-4" /> {label}
            </Button>
            <input
                ref={input}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                hidden
                onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    // Clear it so picking the same file again still fires a change.
                    event.target.value = '';
                    if (files.length > 0) onPick(files);
                }}
            />
        </>
    );
}
