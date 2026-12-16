import { Button } from '@/components/ui/button';
import { type BlogUploadLimits } from '@/types/blog';
import { router, usePage } from '@inertiajs/react';
import { Loader2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

const DEFAULT_LIMITS: BlogUploadLimits = { max_file_bytes: 15 * 1048576, max_total_bytes: null, max_files: 10 };

const megabytes = (bytes: number) => `${Number((bytes / 1048576).toFixed(1))} MB`;

/**
 * Why these files cannot go in one upload, or null when they can. Checked before sending: a file
 * over the server's PHP limit arrives broken, and an upload over its total is dropped before the
 * app can answer with a message (BUG-014).
 */
function uploadProblem(files: File[], limits: BlogUploadLimits): string | null {
    if (files.length > limits.max_files) return `Upload up to ${limits.max_files} images at a time.`;
    const tooBig = files.find((file) => file.size > limits.max_file_bytes);
    if (tooBig) return `"${tooBig.name}" is ${megabytes(tooBig.size)}; the limit is ${megabytes(limits.max_file_bytes)} per image.`;
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (limits.max_total_bytes !== null && total > limits.max_total_bytes) {
        return `These images add up to ${megabytes(total)}; one upload can hold ${megabytes(limits.max_total_bytes)}. Upload fewer at a time.`;
    }
    return null;
}

/**
 * Uploads one or more images to the media library. The server answers with a redirect back to
 * the current page, so the caller's form state is preserved; `onUploaded` can refresh a list.
 */
export function MediaUploadButton({ onUploaded, label = 'Upload images' }: { onUploaded?: () => void; label?: string }) {
    const limits = usePage<{ uploadLimits?: BlogUploadLimits }>().props.uploadLimits ?? DEFAULT_LIMITS;
    const input = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const upload = (fileList: FileList | null) => {
        const files = Array.from(fileList ?? []);
        if (files.length === 0) return;
        const problem = uploadProblem(files, limits);
        if (problem) {
            toast.error(problem);
            if (input.current) input.current.value = '';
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
