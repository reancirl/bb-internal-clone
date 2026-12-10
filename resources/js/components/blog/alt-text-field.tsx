import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { type BlogMedia } from '@/types/blog';
import { router } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';

interface AltTextFieldProps {
    media: BlogMedia;
    /** Called with the saved alt text once the media library has it. */
    onSaved: (alt: string) => void;
    submitLabel?: string;
    autoFocus?: boolean;
}

/**
 * Describe an image where it is being used. The text is saved on the image in the media library,
 * so every post that shows the image gets it.
 */
export function AltTextField({ media, onSaved, submitLabel = 'Save', autoFocus }: AltTextFieldProps) {
    const [alt, setAlt] = useState(media.alt ?? '');
    const [saving, setSaving] = useState(false);

    const save = (e: FormEvent) => {
        e.preventDefault();
        e.stopPropagation();
        const text = alt.trim();
        if (text === '') return;
        router.patch(
            route('admin.blog.media.update', media.id),
            { alt: text },
            {
                preserveScroll: true,
                preserveState: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => onSaved(text),
                onError: (errors) => toast.error(errors.alt ?? 'Could not save the alt text.'),
            },
        );
    };

    return (
        <form onSubmit={save} className="flex gap-2">
            <Input
                value={alt}
                onChange={(e) => setAlt(e.target.value)}
                placeholder="e.g. Cedar deck with a snow-covered railing"
                aria-label="Alt text"
                maxLength={255}
                autoFocus={autoFocus}
                className="h-8 text-xs"
            />
            <Button type="submit" size="sm" className="h-8 shrink-0" disabled={saving || alt.trim() === ''}>
                {submitLabel}
            </Button>
        </form>
    );
}
