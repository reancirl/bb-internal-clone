import { type ClipboardEvent, useEffect, useRef, useState } from 'react';

// The same limits as App\Support\DevTaskImageStorage; the server checks them again.
export const MAX_IMAGES_PER_UPLOAD = 10;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_BATCH_BYTES = 25 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.gif,.webp,' + IMAGE_TYPES.join(',');

/** An image picked or pasted but not uploaded yet, with a preview URL to revoke when it goes. */
export interface PendingImage {
    key: string;
    file: File;
    previewUrl: string;
}

let pendingSequence = 0;

export function toPending(files: File[]): PendingImage[] {
    return files.map((file) => ({ key: 'pending-' + ++pendingSequence, file, previewUrl: URL.createObjectURL(file) }));
}

export function revokePending(images: PendingImage[]): void {
    images.forEach((image) => URL.revokeObjectURL(image.previewUrl));
}

/**
 * Images waiting to go up with a form (a new task, a comment). `add` refuses a set that would break
 * the limits and returns the reason; previews are released when an image is removed or the form unmounts.
 */
export function usePendingImages() {
    const [pending, setPending] = useState<PendingImage[]>([]);
    const latest = useRef(pending);
    latest.current = pending;
    useEffect(() => () => revokePending(latest.current), []);

    const add = (files: File[]): string | null => {
        const error = imageBatchError([...pending.map((image) => image.file), ...files]);
        if (!error) setPending((current) => [...current, ...toPending(files)]);
        return error;
    };

    const remove = (image: PendingImage) => {
        URL.revokeObjectURL(image.previewUrl);
        setPending((current) => current.filter((item) => item.key !== image.key));
    };

    const clear = () => {
        revokePending(pending);
        setPending([]);
    };

    return { pending, files: pending.map((image) => image.file), add, remove, clear };
}

/** Why a batch would be refused, or null if it is fine. `batch` is everything that will go up in one request. */
export function imageBatchError(batch: File[]): string | null {
    const wrongType = batch.find((file) => !IMAGE_TYPES.includes(file.type));
    if (wrongType) return `"${wrongType.name}" is not a JPG, PNG, GIF or WebP image.`;

    const tooBig = batch.find((file) => file.size > MAX_IMAGE_BYTES);
    if (tooBig) return `"${tooBig.name}" is larger than 10 MB.`;

    if (batch.length > MAX_IMAGES_PER_UPLOAD) return `Attach at most ${MAX_IMAGES_PER_UPLOAD} images at a time.`;

    const total = batch.reduce((sum, file) => sum + file.size, 0);
    if (total > MAX_BATCH_BYTES) return 'These images add up to more than 25 MB. Upload them in smaller batches.';

    return null;
}

/** The first image error the server sent ("images" or "images.N"). */
export function serverImageError(errors: Record<string, string | undefined>): string | undefined {
    const key = Object.keys(errors).find((name) => name === 'images' || name.startsWith('images.'));
    return key ? errors[key] : undefined;
}

/**
 * The files a paste carries, or null when it should stay a normal paste: when the clipboard holds
 * plain text (cells copied from a spreadsheet also carry a picture of the cells) or no files.
 */
export function filesFromPaste(event: ClipboardEvent): File[] | null {
    const data = event.clipboardData;
    if (data.getData('text/plain') !== '') return null;

    const files = Array.from(data.files);
    if (files.length === 0) {
        for (const item of Array.from(data.items)) {
            const file = item.kind === 'file' ? item.getAsFile() : null;
            if (file) files.push(file);
        }
    }
    return files.length > 0 ? files : null;
}
