import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { type ClipboardEventHandler, type FormEventHandler, type ReactNode } from 'react';

/**
 * Radix counts a press inside a portaled popper (a Select's list, a menu) or on a toast as outside
 * the panel. Ignore those so picking from a dropdown never closes the panel.
 */
const keepOpenForPopovers = (event: Event) => {
    const target = event.target as Element | null;
    if (target?.closest('[data-radix-popper-content-wrapper], [data-radix-select-viewport], [data-sonner-toaster]')) {
        event.preventDefault();
    }
};

/**
 * An edit panel that slides in from the right: about 36rem wide, full width on phones. The header
 * and footer stay put while the body scrolls. Pass `onSubmit` to make body and footer one form, so
 * Enter in a field and a submit button in the footer both submit it.
 */
export function SidePanel({
    open,
    onOpenChange,
    title,
    description,
    footer,
    children,
    onSubmit,
    onPaste,
    bodyClassName,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: ReactNode;
    description?: ReactNode;
    footer: ReactNode;
    children: ReactNode;
    onSubmit?: FormEventHandler<HTMLFormElement>;
    onPaste?: ClipboardEventHandler<HTMLDivElement>;
    bodyClassName?: string;
}) {
    const wrapperClass = 'flex min-h-0 flex-1 flex-col';
    const content = (
        <>
            <div className={cn('min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4', bodyClassName)}>{children}</div>
            <div className="bg-background flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-6 py-4">{footer}</div>
        </>
    );

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="right"
                className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
                onInteractOutside={keepOpenForPopovers}
                onPaste={onPaste}
            >
                <SheetHeader className="shrink-0 border-b px-6 py-4 pr-12">
                    <SheetTitle>{title}</SheetTitle>
                    {/* Always present, so Radix has a description to point aria-describedby at. */}
                    <SheetDescription className={cn(!description && 'sr-only')}>{description ?? title}</SheetDescription>
                </SheetHeader>

                {onSubmit ? (
                    <form onSubmit={onSubmit} className={wrapperClass}>
                        {content}
                    </form>
                ) : (
                    <div className={wrapperClass}>{content}</div>
                )}
            </SheetContent>
        </Sheet>
    );
}
