import { Card, CardContent } from '@/components/ui/card';
import { formatShortDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { type ProjectPhoto } from '@/types/projects';
import { useState } from 'react';

/**
 * Before and after side by side. Starts on the first Before photo taken and
 * the newest After photo; the strips under each side switch the photo.
 * Expects at least one photo on each side.
 */
export function PhotoCompare({ before, after }: { before: ProjectPhoto[]; after: ProjectPhoto[] }) {
    // `before` and `after` arrive newest first.
    const [beforeId, setBeforeId] = useState(before[before.length - 1].id);
    const [afterId, setAfterId] = useState(after[0].id);

    const left = before.find((p) => p.id === beforeId) ?? before[before.length - 1];
    const right = after.find((p) => p.id === afterId) ?? after[0];

    return (
        <Card>
            <CardContent className="grid gap-4 p-4 md:grid-cols-2">
                <CompareSide label="Before" photo={left} options={before} selectedId={left.id} onSelect={setBeforeId} />
                <CompareSide label="After" photo={right} options={after} selectedId={right.id} onSelect={setAfterId} />
            </CardContent>
        </Card>
    );
}

function CompareSide({
    label,
    photo,
    options,
    selectedId,
    onSelect,
}: {
    label: string;
    photo: ProjectPhoto;
    options: ProjectPhoto[];
    selectedId: number;
    onSelect: (id: number) => void;
}) {
    return (
        <div className="flex min-w-0 flex-col gap-2">
            <div className="bg-muted/40 relative aspect-[4/3] overflow-hidden rounded-md border">
                <img src={photo.full_url} alt={photo.caption ?? `${label} photo`} className="h-full w-full object-contain" />
                <span className="absolute top-2 left-2 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                    {label} · {formatShortDay(photo.taken_on)}
                </span>
            </div>
            {photo.caption && <p className="text-muted-foreground text-sm">{photo.caption}</p>}
            {options.length > 1 && (
                <div className="flex gap-1.5 overflow-x-auto pb-1" role="listbox" aria-label={`${label} photos`}>
                    {options.map((p) => (
                        <button
                            key={p.id}
                            type="button"
                            role="option"
                            aria-selected={p.id === selectedId}
                            onClick={() => onSelect(p.id)}
                            className={cn(
                                'shrink-0 overflow-hidden rounded border-2',
                                p.id === selectedId ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
                            )}
                        >
                            <img src={p.thumb_url} alt={p.caption ?? p.original_name} loading="lazy" className="h-14 w-14 object-cover" />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
