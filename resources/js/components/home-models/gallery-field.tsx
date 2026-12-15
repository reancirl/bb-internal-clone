import { ImageField } from '@/components/site-pages/image-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { HomeModelGalleryImage } from '@/types/home-models';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

/** The model's photo gallery: add, replace, reorder and remove photos. */
export function GalleryField({
    value,
    onChange,
    errors,
}: {
    value: HomeModelGalleryImage[];
    onChange: (value: HomeModelGalleryImage[]) => void;
    errors: Record<string, string | undefined>;
}) {
    const set = (i: number, item: HomeModelGalleryImage | null) =>
        onChange(item === null ? value.filter((_, j) => j !== i) : value.map((old, j) => (j === i ? item : old)));
    const move = (i: number, by: number) => {
        const next = [...value];
        [next[i], next[i + by]] = [next[i + by], next[i]];
        onChange(next);
    };

    return (
        <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {value.map((item, i) => (
                    <div key={i} className="space-y-2 rounded-md border p-3">
                        <div className="flex items-center justify-between">
                            <span className="text-muted-foreground text-xs font-medium">Photo {i + 1}</span>
                            <div className="flex">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={i === 0}
                                    onClick={() => move(i, -1)}
                                    aria-label="Move earlier"
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    disabled={i === value.length - 1}
                                    onClick={() => move(i, 1)}
                                    aria-label="Move later"
                                >
                                    <ArrowDown className="h-4 w-4" />
                                </Button>
                                <Button type="button" variant="ghost" size="icon" onClick={() => set(i, null)} aria-label="Remove photo">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                        <ImageField
                            value={item}
                            onChange={(image) =>
                                set(
                                    i,
                                    image === null
                                        ? null
                                        : {
                                              ...image,
                                              caption: item.caption,
                                              width: image.media ? null : item.width,
                                              height: image.media ? null : item.height,
                                          },
                                )
                            }
                        />
                        <Label htmlFor={`gallery-caption-${i}`}>Caption</Label>
                        <Input
                            id={`gallery-caption-${i}`}
                            value={item.caption ?? ''}
                            maxLength={200}
                            onChange={(e) => set(i, { ...item, caption: e.target.value })}
                        />
                        {errors[`gallery.${i}`] && <p className="text-destructive text-xs">{errors[`gallery.${i}`]}</p>}
                        {errors[`gallery.${i}.caption`] && <p className="text-destructive text-xs">{errors[`gallery.${i}.caption`]}</p>}
                    </div>
                ))}
            </div>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={value.length >= 40}
                onClick={() => onChange([...value, { media: '', src: '', alt: '', width: null, height: null }])}
            >
                <Plus className="h-4 w-4" /> Add photo
            </Button>
        </div>
    );
}
