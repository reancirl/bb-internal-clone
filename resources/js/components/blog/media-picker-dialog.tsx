import { AltTextField } from '@/components/blog/alt-text-field';
import { MediaUploadButton } from '@/components/blog/media-upload-button';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type BlogMedia } from '@/types/blog';
import { router } from '@inertiajs/react';
import { ImageIcon, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface MediaPickerDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The page's optional `media` prop: undefined until the picker loads it. */
    media: BlogMedia[] | undefined;
    /** The page's optional `mediaTotal` prop: how many images the library holds. */
    total?: number;
    onSelect: (media: BlogMedia) => void;
    title?: string;
}

const PICKER_STEP = 60; // BlogPostController::PICKER_STEP

const reloadMedia = () => router.reload({ only: ['media', 'mediaTotal'] });

export function MediaPickerDialog({ open, onOpenChange, media, total, onSelect, title = 'Choose an image' }: MediaPickerDialogProps) {
    const [loadingMore, setLoadingMore] = useState(false);
    // The newest images come first; older ones load in steps instead of being out of reach (BUG-015).
    const remaining = media !== undefined && total !== undefined ? total - media.length : 0;
    const showMore = () =>
        router.reload({
            only: ['media', 'mediaTotal'],
            data: { media_limit: (media?.length ?? 0) + PICKER_STEP },
            onStart: () => setLoadingMore(true),
            onFinish: () => setLoadingMore(false),
        });

    // An image picked without alt text: ask for a description before using it (FEAT-016).
    const [describing, setDescribing] = useState<BlogMedia | null>(null);

    useEffect(() => {
        if (open) reloadMedia();
        else setDescribing(null);
    }, [open]);

    const use = (item: BlogMedia) => {
        onSelect(item);
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>Pick from the media library, or upload new images.</DialogDescription>
                </DialogHeader>

                {!describing && (
                    <div className="flex justify-end">
                        <MediaUploadButton onUploaded={reloadMedia} />
                    </div>
                )}

                {describing ? (
                    <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
                        <img src={describing.thumb_url} alt="" className="aspect-[4/3] w-full rounded-md border object-cover" />
                        <div className="space-y-3">
                            <div className="space-y-1">
                                <p className="text-sm font-medium">Describe this image</p>
                                <p className="text-muted-foreground text-xs">
                                    Search engines and screen readers rely on alt text to know what an image shows. It is saved in the media library,
                                    so you only write it once.
                                </p>
                            </div>
                            <AltTextField media={describing} autoFocus submitLabel="Save and use" onSaved={(alt) => use({ ...describing, alt })} />
                            <div className="flex gap-2">
                                <Button variant="ghost" size="sm" onClick={() => setDescribing(null)}>
                                    Back
                                </Button>
                                <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => use(describing)}>
                                    Use without alt text
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : media === undefined ? (
                    <div className="text-muted-foreground flex h-48 items-center justify-center gap-2 text-sm">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading images…
                    </div>
                ) : media.length === 0 ? (
                    <div className="text-muted-foreground flex h-48 flex-col items-center justify-center gap-2 text-sm">
                        <ImageIcon className="h-6 w-6" />
                        No images yet. Upload one to get started.
                    </div>
                ) : (
                    <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-4">
                        {media.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => (item.alt ? use(item) : setDescribing(item))}
                                className="group focus-visible:ring-ring overflow-hidden rounded-md border text-left focus-visible:ring-2 focus-visible:outline-none"
                            >
                                <img
                                    src={item.thumb_url}
                                    alt={item.alt ?? ''}
                                    loading="lazy"
                                    className="aspect-[4/3] w-full object-cover transition group-hover:opacity-90"
                                />
                                <span className="text-muted-foreground block truncate px-2 py-1 text-xs">
                                    {item.alt || item.original_name || 'Untitled'}
                                </span>
                                {!item.alt && <span className="block px-2 pb-1.5 text-[11px] text-amber-700 dark:text-amber-400">No alt text</span>}
                            </button>
                        ))}
                    </div>
                )}

                {!describing && remaining > 0 && (
                    <div className="flex justify-center">
                        <Button variant="outline" size="sm" disabled={loadingMore} onClick={showMore}>
                            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                            Show more ({remaining} older {remaining === 1 ? 'image' : 'images'})
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
