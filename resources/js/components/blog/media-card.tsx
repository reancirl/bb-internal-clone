import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { type BlogMedia } from '@/types/blog';
import { router } from '@inertiajs/react';
import { Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

const formatSize = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** One image in the media library: thumbnail, alt text (saved on blur), copy link, delete. */
export function MediaCard({ media, onDelete }: { media: BlogMedia; onDelete: (media: BlogMedia) => void }) {
    const [alt, setAlt] = useState(media.alt ?? '');

    const saveAlt = () => {
        if (alt === (media.alt ?? '')) return;
        router.patch(
            route('admin.blog.media.update', media.id),
            { alt },
            {
                preserveScroll: true,
                preserveState: true,
                onError: (errors) => toast.error(errors.alt ?? 'Could not save the alt text.'),
            },
        );
    };

    const copyLink = async () => {
        await navigator.clipboard.writeText(new URL(media.url, window.location.origin).toString());
        toast.success('Image link copied.');
    };

    return (
        <Card className="overflow-hidden p-0">
            <a href={media.url} target="_blank" rel="noreferrer" className="block">
                <img src={media.thumb_url} alt={media.alt ?? ''} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </a>
            <div className="space-y-2 p-3">
                <p className="truncate text-xs font-medium" title={media.original_name ?? undefined}>
                    {media.original_name ?? 'Untitled'}
                </p>
                <p className="text-muted-foreground text-xs tabular-nums">
                    {media.width}×{media.height} · {formatSize(media.size_bytes)}
                </p>
                <Input
                    value={alt}
                    onChange={(e) => setAlt(e.target.value)}
                    onBlur={saveAlt}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    placeholder="Describe the image (alt text)"
                    aria-label={`Alt text for ${media.original_name ?? 'image'}`}
                    maxLength={255}
                    className="h-8 text-xs"
                />
                <div className="flex justify-between">
                    <Button variant="ghost" size="sm" className="h-8 gap-1.5 px-2 text-xs" onClick={copyLink}>
                        <Copy className="h-3.5 w-3.5" /> Copy link
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive h-8 w-8 p-0"
                        aria-label={`Delete ${media.original_name ?? 'image'}`}
                        onClick={() => onDelete(media)}
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
            </div>
        </Card>
    );
}
