import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { type LogPhoto } from '@/types/daily-logs';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface LogPhotoViewerState {
    photos: LogPhoto[];
    index: number;
}

/** Full-size viewer for the photos of one log, with previous / next. */
export function LogPhotoViewer({ state, onChange }: { state: LogPhotoViewerState | null; onChange: (state: LogPhotoViewerState | null) => void }) {
    const step = (delta: number) => {
        if (!state) return;
        onChange({ ...state, index: (state.index + delta + state.photos.length) % state.photos.length });
    };

    return (
        <Dialog open={state !== null} onOpenChange={(open) => !open && onChange(null)}>
            <DialogContent className="sm:max-w-3xl">
                {state && (
                    <>
                        <DialogHeader>
                            <DialogTitle>
                                Photo {state.index + 1} of {state.photos.length}
                            </DialogTitle>
                            <DialogDescription className="sr-only">Jobsite photo viewer</DialogDescription>
                        </DialogHeader>
                        <div className="relative flex items-center justify-center">
                            <img
                                src={route('daily-logs.photos.show', state.photos[state.index].id)}
                                alt="Jobsite photo"
                                className="max-h-[70vh] w-auto rounded-md object-contain"
                            />
                            {state.photos.length > 1 && (
                                <>
                                    <Button
                                        variant="secondary"
                                        size="icon"
                                        className="absolute left-2"
                                        aria-label="Previous photo"
                                        onClick={() => step(-1)}
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="icon"
                                        className="absolute right-2"
                                        aria-label="Next photo"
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
