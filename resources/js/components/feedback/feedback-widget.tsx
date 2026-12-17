import InputError from '@/components/input-error';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { FeedbackDraft, FeedbackErrors, FeedbackField } from '@/lib/feedback';
import {
    buildFeedbackRequest,
    EMPTY_FEEDBACK_DRAFT,
    interpretFeedbackResponse,
    isTextField,
    NETWORK_ERROR_MESSAGE,
    reviewScreenshots,
    screenshotsFromClipboard,
    validateFeedback,
} from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { AlertCircleIcon, CircleCheck, Flag, X } from 'lucide-react';
import type { AnimationEvent, ChangeEvent, FormEvent } from 'react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

const PANEL_ID = 'feedback-panel';

/** Matches `duration-200` on the panel. The timeout is only a fallback if the exit animation never ends. */
const PANEL_EXIT_MS = 300;

/**
 * A stable function that always runs the latest `handler`, so window listeners
 * can read current state without re-subscribing. Stands in for React 19.2's
 * `useEffectEvent`; this app is on React 19.0.
 */
function useLatestCallback<Args extends unknown[]>(handler: (...args: Args) => void): (...args: Args) => void {
    const ref = useRef(handler);

    useLayoutEffect(() => {
        ref.current = handler;
    });

    return useCallback((...args: Args) => ref.current(...args), []);
}

/**
 * Floating "Send feedback" button + panel that files bug reports with Planora
 * through POST /api/bug-report (FEAT-004). Mounted once in app.tsx so it shows
 * on every page, including login.
 */
export default function FeedbackWidget() {
    const [open, setOpen] = useState(false);
    const [panelPresent, setPanelPresent] = useState(false);
    const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK_DRAFT);
    const [errors, setErrors] = useState<FeedbackErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [sent, setSent] = useState(false);

    const toggleRef = useRef<HTMLButtonElement>(null);
    const titleRef = useRef<HTMLInputElement>(null);
    const successCloseRef = useRef<HTMLButtonElement>(null);
    const hasOpened = useRef(false);

    function resetForm() {
        setDraft(EMPTY_FEEDBACK_DRAFT);
        setErrors({});
        setFormError(null);
        setSent(false);
    }

    function openPanel() {
        setPanelPresent(true);
        setOpen(true);
    }

    // Closing keeps an unsent draft. A sent report is cleared once the panel has finished leaving.
    function close() {
        setOpen(false);
    }

    const finishClose = useLatestCallback(() => {
        setPanelPresent(false);

        if (sent) {
            resetForm();
        }
    });

    function updateField(field: Exclude<FeedbackField, 'screenshots'>, value: string) {
        setDraft((current) => ({ ...current, [field]: value }));
        setErrors((current) => ({ ...current, [field]: undefined }));
    }

    function applyScreenshots(files: File[]) {
        const review = reviewScreenshots(files);

        setDraft((current) => ({ ...current, screenshots: review.files }));
        setErrors((current) => ({ ...current, screenshots: review.error }));
    }

    function pickScreenshots(event: ChangeEvent<HTMLInputElement>) {
        applyScreenshots([...draft.screenshots, ...Array.from(event.target.files ?? [])]);

        // Allow picking the same file again after removing it.
        event.target.value = '';
    }

    function removeScreenshot(index: number) {
        applyScreenshots(draft.screenshots.filter((_, i) => i !== index));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const validationErrors = validateFeedback(draft);

        setFormError(null);

        if (Object.keys(validationErrors).length > 0) {
            setErrors((current) => ({ screenshots: current.screenshots, ...validationErrors }));

            return;
        }

        setSubmitting(true);

        try {
            const { body, headers } = buildFeedbackRequest(draft, window.location.pathname + window.location.search);
            const response = await fetch(route('api.bug-report.store'), { method: 'POST', headers, body });
            const result = interpretFeedbackResponse(response.status, await response.text());

            if (result.ok) {
                setSent(true);
            } else {
                setErrors(result.fieldErrors);
                setFormError(result.formError ?? null);
            }
        } catch {
            setFormError(NETWORK_ERROR_MESSAGE);
        } finally {
            setSubmitting(false);
        }
    }

    const onPaste = useLatestCallback((event: ClipboardEvent) => {
        const clipboard = event.clipboardData;

        if (!clipboard) {
            return;
        }

        const pasted = screenshotsFromClipboard(clipboard, draft.screenshots.length);

        if (pasted.length === 0) {
            return;
        }

        // Still let text paste into a field when the clipboard also has text.
        if (!isTextField(event.target) || clipboard.getData('text/plain') === '') {
            event.preventDefault();
        }

        applyScreenshots([...draft.screenshots, ...pasted]);
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);

        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open]);

    useEffect(() => {
        if (!open || sent) {
            return;
        }

        window.addEventListener('paste', onPaste);

        return () => window.removeEventListener('paste', onPaste);
    }, [open, sent, onPaste]);

    useEffect(() => {
        if (open) {
            hasOpened.current = true;
            titleRef.current?.focus();
        } else if (hasOpened.current) {
            toggleRef.current?.focus();
        }
    }, [open]);

    useEffect(() => {
        if (sent) {
            successCloseRef.current?.focus();
        }
    }, [sent]);

    useEffect(() => {
        if (open || !panelPresent) {
            return;
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            finishClose();

            return;
        }

        const timer = window.setTimeout(finishClose, PANEL_EXIT_MS);

        return () => window.clearTimeout(timer);
    }, [open, panelPresent, finishClose]);

    function handlePanelAnimationEnd(event: AnimationEvent<HTMLDivElement>) {
        if (event.target !== event.currentTarget || open) {
            return;
        }

        finishClose();
    }

    function describedBy(field: FeedbackField, ...extraIds: string[]) {
        const ids = [...extraIds];

        if (errors[field]) {
            ids.push(`feedback-${field}-error`);
        }

        return ids.length > 0 ? ids.join(' ') : undefined;
    }

    return (
        <>
            {panelPresent && (
                <div
                    id={PANEL_ID}
                    role="dialog"
                    aria-modal="false"
                    aria-hidden={!open}
                    inert={open ? undefined : true}
                    aria-labelledby="feedback-heading"
                    aria-describedby="feedback-subtext"
                    onAnimationEnd={handlePanelAnimationEnd}
                    className={cn(
                        'bg-popover text-popover-foreground fill-mode-both fixed right-6 bottom-[calc(88px+var(--bottom-nav-offset))] z-50 max-h-[calc(100vh-120px-var(--bottom-nav-offset))] w-[min(400px,calc(100vw-48px))] origin-bottom-right overflow-y-auto rounded-xl border p-5 shadow-lg duration-200 ease-out motion-reduce:animate-none',
                        open
                            ? 'animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2'
                            : 'animate-out fade-out-0 zoom-out-95 slide-out-to-bottom-2 pointer-events-none',
                    )}
                >
                    {sent ? (
                        <div className="flex flex-col items-center gap-3 py-6 text-center">
                            <CircleCheck className="text-primary size-10" />
                            <h2 id="feedback-heading" className="text-base font-semibold">
                                Thanks — we got it.
                            </h2>
                            <p id="feedback-subtext" className="text-muted-foreground text-sm">
                                Your feedback was sent.
                            </p>
                            <Button ref={successCloseRef} type="button" variant="outline" onClick={close}>
                                Close
                            </Button>
                        </div>
                    ) : (
                        <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                            <div className="space-y-1">
                                <h2 id="feedback-heading" className="text-base font-semibold">
                                    Send feedback
                                </h2>
                                <p id="feedback-subtext" className="text-muted-foreground text-sm">
                                    Tell us what happened.
                                </p>
                            </div>

                            {formError && (
                                <Alert variant="destructive">
                                    <AlertCircleIcon className="size-4" />
                                    <AlertDescription>{formError}</AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="feedback-title">Title</Label>
                                <Input
                                    ref={titleRef}
                                    id="feedback-title"
                                    required
                                    value={draft.title}
                                    onChange={(event) => updateField('title', event.target.value)}
                                    aria-invalid={Boolean(errors.title)}
                                    aria-describedby={describedBy('title')}
                                />
                                <InputError id="feedback-title-error" message={errors.title} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="feedback-description">
                                    Description <span className="text-muted-foreground font-normal">(optional)</span>
                                </Label>
                                <Textarea
                                    id="feedback-description"
                                    className="min-h-24"
                                    value={draft.description}
                                    onChange={(event) => updateField('description', event.target.value)}
                                    aria-invalid={Boolean(errors.description)}
                                    aria-describedby={describedBy('description')}
                                />
                                <InputError id="feedback-description-error" message={errors.description} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="feedback-name">
                                        Name <span className="text-muted-foreground font-normal">(optional)</span>
                                    </Label>
                                    <Input
                                        id="feedback-name"
                                        autoComplete="name"
                                        value={draft.name}
                                        onChange={(event) => updateField('name', event.target.value)}
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={describedBy('name')}
                                    />
                                    <InputError id="feedback-name-error" message={errors.name} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="feedback-email">
                                        Email <span className="text-muted-foreground font-normal">(optional)</span>
                                    </Label>
                                    <Input
                                        id="feedback-email"
                                        type="email"
                                        autoComplete="email"
                                        value={draft.email}
                                        onChange={(event) => updateField('email', event.target.value)}
                                        aria-invalid={Boolean(errors.email)}
                                        aria-describedby={describedBy('email')}
                                    />
                                    <InputError id="feedback-email-error" message={errors.email} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="feedback-screenshots">
                                    Screenshots <span className="text-muted-foreground font-normal">(optional)</span>
                                </Label>
                                <Input
                                    id="feedback-screenshots"
                                    type="file"
                                    multiple
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={pickScreenshots}
                                    aria-invalid={Boolean(errors.screenshots)}
                                    aria-describedby={describedBy('screenshots', 'feedback-screenshots-hint')}
                                />
                                <p id="feedback-screenshots-hint" className="text-muted-foreground text-xs">
                                    Paste a screenshot with Ctrl+V, or choose up to 5 images. PNG, JPEG, or WebP. 5 MB each.
                                </p>
                                {draft.screenshots.length > 0 && (
                                    <ul className="grid gap-1">
                                        {draft.screenshots.map((file, index) => (
                                            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 text-sm">
                                                <span className="truncate">{file.name}</span>
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    className="h-auto shrink-0 p-0"
                                                    aria-label={`Remove ${file.name}`}
                                                    onClick={() => removeScreenshot(index)}
                                                >
                                                    Remove
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <InputError id="feedback-screenshots-error" message={errors.screenshots} />
                            </div>

                            <div className="grid gap-2">
                                <Button type="submit" disabled={submitting} className="w-full">
                                    {submitting ? 'Sending…' : 'Send feedback'}
                                </Button>
                                <p className="text-muted-foreground text-center text-xs">The current page is included automatically.</p>
                            </div>
                        </form>
                    )}
                </div>
            )}

            <Button
                ref={toggleRef}
                type="button"
                size="icon"
                aria-label={open ? 'Close feedback' : 'Send feedback'}
                aria-expanded={open}
                aria-controls={PANEL_ID}
                onClick={() => (open ? close() : openPanel())}
                className="fixed right-6 bottom-[calc(1.5rem+var(--bottom-nav-offset))] z-50 size-13 rounded-full shadow-lg [&_svg:not([class*=size-])]:size-5"
            >
                <span className="relative size-5">
                    <Flag
                        className={cn(
                            'absolute inset-0 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none',
                            open ? 'scale-50 rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100',
                        )}
                    />
                    <X
                        className={cn(
                            'absolute inset-0 transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none',
                            open ? 'scale-100 rotate-0 opacity-100' : 'scale-50 -rotate-90 opacity-0',
                        )}
                    />
                </span>
            </Button>
        </>
    );
}
