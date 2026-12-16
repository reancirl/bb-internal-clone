import { MediaPickerDialog } from '@/components/blog/media-picker-dialog';
import { useSiteImageUrl } from '@/components/site-pages/blocks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { BlogMedia } from '@/types/blog';
import type { SiteImage } from '@/types/site-pages';
import { usePage } from '@inertiajs/react';
import { ImageIcon } from 'lucide-react';
import { useState } from 'react';

interface PickerProps {
    media?: BlogMedia[];
    mediaTotal?: number;
    [key: string]: unknown;
}

/**
 * Page builder image field: pick from the blog's media library, or keep a file from the website's
 * /images folder (pages copied from the site start with those). Alt text left blank falls back
 * to the media library's description on the website.
 */
export function ImageField({
    value,
    onChange,
    readOnly,
}: {
    value: SiteImage | null;
    onChange: (value: SiteImage | null) => void;
    readOnly?: boolean;
}) {
    const { media, mediaTotal } = usePage<PickerProps>().props;
    const [open, setOpen] = useState(false);
    const url = useSiteImageUrl(value);

    // A new image starts with a blank alt so the library's description is used, never the old
    // image's description.
    const choose = (item: BlogMedia) => onChange({ media: item.uuid, src: '', alt: '' });

    return (
        <div className="space-y-2">
            <div className="bg-muted relative aspect-[4/3] w-full overflow-hidden rounded-md border">
                {url ? (
                    <img src={url} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                    <div className="text-muted-foreground absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center text-xs">
                        <ImageIcon className="size-5" />
                        {value?.src ? <span className="break-all">{value.src}</span> : <span>No image</span>}
                    </div>
                )}
            </div>
            {value?.src && <p className="text-muted-foreground text-xs break-all">From the website: {value.src}</p>}
            <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={readOnly} onClick={() => setOpen(true)}>
                    {value ? 'Replace' : 'Choose image'}
                </Button>
                {value && (
                    <Button type="button" variant="ghost" size="sm" disabled={readOnly} onClick={() => onChange(null)}>
                        Remove
                    </Button>
                )}
            </div>
            {value && (
                <Input
                    value={value.alt}
                    disabled={readOnly}
                    maxLength={500}
                    placeholder={value.media ? 'Alt text (blank uses the library’s)' : 'Alt text: what the image shows'}
                    onChange={(e) => onChange({ ...value, alt: e.target.value })}
                />
            )}
            <MediaPickerDialog open={open} onOpenChange={setOpen} media={media} total={mediaTotal} onSelect={choose} />
        </div>
    );
}
