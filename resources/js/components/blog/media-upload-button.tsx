import { Button } from '@/components/ui/button';
import { router } from '@inertiajs/react';
import { Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

const MAX_FILES = 10;

/**
 * Uploads one or more images to the media library. The server answers with a redirect back to
 * the current page, so the caller's form state is preserved; `onUploaded` can refresh a list.
 */
export function MediaUploadButton({ onUploaded, label = 'Upload images' }: { onUploaded?: () => void; label?: string }) {
    const input = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const upload = (fileList: FileList | null) => {
        const files = Array.from(fileList ?? []);
        if (files.length === 0) return;
        if (files.length > MAX_FILES) {
            toast.error(`Upload up to ${MAX_FILES} images at a time.`);
            return;
        }

        router.post(
            route('admin.blog.media.store'),
            { files },
            {
                forceFormData: true,
                preserveState: true,
                preserveScroll: true,
                onStart: () => setUploading(true),
                onFinish: () => {
                    setUploading(false);
                    if (input.current) input.current.value = '';
                },
                onSuccess: () => onUploaded?.(),
                onError: (errors) => toast.error(Object.values(errors)[0] ?? 'Upload failed.'),
            },
        );
    };

    return (
        <>
            <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(e) => upload(e.target.files)}
            />
            <Button type="button" variant="outline" className="gap-2" disabled={uploading} onClick={() => input.current?.click()}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {uploading ? 'Uploading…' : label}
            </Button>
        </>
    );
}
