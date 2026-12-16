import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent } from 'react';

export interface ViewerImage {
    src: string;
    name: string;
}

/**
 * Full-size view of one image from a set, over the page, with previous / next (buttons or the arrow
 * keys). Opened over the task panel, it closes on its own without closing the panel.
 */
export function ImageViewer({
    images,
    index,
    onIndexChange,
}: {
    images: ViewerImage[];
    index: number | null;
    onIndexChange: (index: number | null) => void;
}) {
    const current = index !== null ? images[index] : undefined;
    const step = (delta: number) => {
        if (index === null || images.length < 2) return;
        onIndexChange((index + delta + images.length) % images.length);
    };

    const keyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft') step(-1);
        if (event.key === 'ArrowRight') step(1);
    };

    return (
        <Dialog open={current !== undefined} onOpenChange={(open) => !open && onIndexChange(null)}>
            <DialogContent
                className="sm:max-w-4xl"
                onKeyDown={keyDown}
                // Keep a paste here from reaching the task panel or the comment box behind it.
                onPaste={(event) => event.stopPropagation()}
            >
                {current && index !== null && (
                    <>
                        <DialogHeader className="pr-8">
                            <DialogTitle className="truncate">{current.name}</DialogTitle>
                            <DialogDescription>{images.length > 1 ? `Image ${index + 1} of ${images.length}` : 'Image'}</DialogDescription>
                        </DialogHeader>
                        <div className="relative flex items-center justify-center">
                            <img src={current.src} alt={current.name} className="max-h-[75vh] w-auto max-w-full rounded-md object-contain" />
                            {images.length > 1 && (
                                <>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon"
                                        className="absolute left-2"
                                        aria-label="Previous image"
                                        onClick={() => step(-1)}
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="icon"
                                        className="absolute right-2"
                                        aria-label="Next image"
                                        onClick={() => step(1)}
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </>
                            )}
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}
