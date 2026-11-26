export type FeedbackField = 'title' | 'description' | 'name' | 'email' | 'screenshots';

export type FeedbackErrors = Partial<Record<FeedbackField, string>>;

export type FeedbackDraft = {
    title: string;
    description: string;
    name: string;
    email: string;
    screenshots: File[];
};

export type FeedbackResult = { ok: true } | { ok: false; fieldErrors: FeedbackErrors; formError?: string };

export const EMPTY_FEEDBACK_DRAFT: FeedbackDraft = {
    title: '',
    description: '',
    name: '',
    email: '',
    screenshots: [],
};

export const NETWORK_ERROR_MESSAGE = 'Could not send this report right now. Please try again shortly.';

const MAX_TITLE_LENGTH = 255;
const MAX_DESCRIPTION_LENGTH = 5000;
const MAX_NAME_LENGTH = 120;
const MAX_SCREENSHOTS = 5;
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GENERIC_CLIPBOARD_NAMES = ['', 'image.png', 'blob'];
const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

const SCREENSHOT_EXTENSIONS = new Map([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
]);

const FIELD_FOR_API_KEY = new Map<string, FeedbackField>([
    ['title', 'title'],
    ['description', 'description'],
    ['reporter_name', 'name'],
    ['reporter_email', 'email'],
    ['screenshots', 'screenshots'],
]);

export function validateFeedback(draft: FeedbackDraft): FeedbackErrors {
    const errors: FeedbackErrors = {};
    const title = draft.title.trim();
    const email = draft.email.trim();

    if (title === '') {
        errors.title = 'Enter a title.';
    } else if (title.length > MAX_TITLE_LENGTH) {
        errors.title = `Keep the title to ${MAX_TITLE_LENGTH} characters or fewer.`;
    }

    if (draft.description.trim().length > MAX_DESCRIPTION_LENGTH) {
        errors.description = `Keep the description to ${MAX_DESCRIPTION_LENGTH} characters or fewer.`;
    }

    if (draft.name.trim().length > MAX_NAME_LENGTH) {
        errors.name = `Keep the name to ${MAX_NAME_LENGTH} characters or fewer.`;
    }

    if (email !== '' && !EMAIL_PATTERN.test(email)) {
        errors.email = 'Enter a valid email address.';
    }

    const screenshotError = reviewScreenshots(draft.screenshots).error;

    if (screenshotError) {
        errors.screenshots = screenshotError;
    }

    return errors;
}

/**
 * Keeps the screenshots that can be sent and explains why any were dropped.
 */
export function reviewScreenshots(files: File[]): {
    files: File[];
    error?: string;
} {
    const messages: string[] = [];
    const supported = files.filter((file) => SCREENSHOT_EXTENSIONS.has(file.type));

    if (supported.length < files.length) {
        messages.push('Screenshots must be PNG, JPEG, or WebP.');
    }

    const withinSize = supported.filter((file) => file.size <= MAX_SCREENSHOT_BYTES);

    if (withinSize.length < supported.length) {
        messages.push('Each screenshot must be 5 MB or less.');
    }

    if (withinSize.length > MAX_SCREENSHOTS) {
        messages.push('You can attach up to 5 screenshots.');
    }

    return {
        files: withinSize.slice(0, MAX_SCREENSHOTS),
        error: messages.length > 0 ? messages.join(' ') : undefined,
    };
}

/**
 * Pulls pasted images off the clipboard, normalising their type and giving
 * generically named ones (e.g. "image.png") a numbered screenshot name.
 */
export function screenshotsFromClipboard(clipboard: DataTransfer, existingCount: number): File[] {
    let files = Array.from(clipboard.files);

    if (files.length === 0) {
        files = Array.from(clipboard.items)
            .filter((item) => item.kind === 'file')
            .map((item) => item.getAsFile())
            .filter((file): file is File => file !== null);
    }

    return files
        .map((file) => ({
            file,
            type: file.type === 'image/jpg' ? 'image/jpeg' : file.type,
        }))
        .filter(({ type }) => SCREENSHOT_EXTENSIONS.has(type))
        .map(({ file, type }, index) => {
            const name = GENERIC_CLIPBOARD_NAMES.includes(file.name)
                ? `screenshot-${existingCount + index + 1}.${SCREENSHOT_EXTENSIONS.get(type)}`
                : file.name;

            return name === file.name && type === file.type
                ? file
                : new File([file], name, {
                      type,
                      lastModified: file.lastModified,
                  });
        });
}

/**
 * Whether pasting into this element should keep the browser's default text paste.
 */
export function isTextField(target: EventTarget | null): boolean {
    if (target instanceof HTMLTextAreaElement) {
        return true;
    }

    if (target instanceof HTMLInputElement) {
        return !['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'].includes(target.type);
    }

    return target instanceof HTMLElement && target.isContentEditable;
}

/**
 * Appends the page the report came from, trimming the user's text (never the
 * page line) so the whole description stays within Planora's limit.
 */
export function describeWithPage(description: string, location: string): string {
    const pageLine = `Page: ${location === '/' ? 'Homepage' : location}`;
    const text = description.trim();

    if (text === '') {
        return pageLine.slice(0, MAX_DESCRIPTION_LENGTH);
    }

    const suffix = `\n\n${pageLine}`;
    const room = MAX_DESCRIPTION_LENGTH - suffix.length;

    if (room <= 0) {
        return pageLine.slice(0, MAX_DESCRIPTION_LENGTH);
    }

    let kept = text.slice(0, room);

    // Don't leave half of a surrogate pair (e.g. an emoji) at the cut.
    if (kept.length < text.length && /[\uD800-\uDBFF]$/.test(kept)) {
        kept = kept.slice(0, -1);
    }

    return `${kept}${suffix}`;
}

export function buildFeedbackRequest(draft: FeedbackDraft, location: string): { body: BodyInit; headers: Record<string, string> } {
    // The widget only files bug reports for now.
    const fields: Record<string, string> = {
        type: 'bug',
        title: draft.title.trim(),
        description: describeWithPage(draft.description, location),
    };
    const name = draft.name.trim();
    const email = draft.email.trim();

    if (name !== '') {
        fields.reporter_name = name;
    }

    if (email !== '') {
        fields.reporter_email = email;
    }

    if (draft.screenshots.length === 0) {
        return {
            body: JSON.stringify(fields),
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
        };
    }

    const form = new FormData();

    Object.entries(fields).forEach(([key, value]) => form.append(key, value));
    draft.screenshots.forEach((file) => form.append('screenshots[]', file, file.name));

    // No Content-Type: the browser sets it with the multipart boundary.
    return { body: form, headers: { Accept: 'application/json' } };
}

export function interpretFeedbackResponse(status: number, responseText: string): FeedbackResult {
    if (status === 201) {
        return { ok: true };
    }

    if (status === 404) {
        return failure('This form is misconfigured.');
    }

    if (status === 429) {
        return failure('Please wait a moment and try again.');
    }

    const body = parseJson(responseText);

    if (isRecord(body) && isRecord(body.errors)) {
        const fieldErrors: FeedbackErrors = {};
        const bannerMessages: string[] = [];

        for (const [key, value] of Object.entries(body.errors)) {
            const message = errorMessage(value);

            if (message === '') {
                continue;
            }

            const field = /^screenshots(\.|\[|$)/.test(key) ? 'screenshots' : FIELD_FOR_API_KEY.get(key);

            if (field) {
                fieldErrors[field] = fieldErrors[field] ? `${fieldErrors[field]} ${message}` : message;
            } else {
                bannerMessages.push(message);
            }
        }

        if (Object.keys(fieldErrors).length > 0 || bannerMessages.length > 0) {
            return {
                ok: false,
                fieldErrors,
                formError: bannerMessages.length > 0 ? bannerMessages.join(' ') : undefined,
            };
        }
    }

    if (isRecord(body) && typeof body.error === 'string' && body.error !== '') {
        return failure(body.error);
    }

    return failure(GENERIC_ERROR_MESSAGE);
}

function failure(formError: string): FeedbackResult {
    return { ok: false, fieldErrors: {}, formError };
}

function errorMessage(value: unknown): string {
    if (typeof value === 'string') {
        return value;
    }

    if (Array.isArray(value)) {
        return value.filter((item): item is string => typeof item === 'string').join(' ');
    }

    return '';
}

function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}
