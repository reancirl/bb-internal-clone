import { cn } from '@/lib/utils';
import { type Lead } from '@/types/crm';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { ChevronRight } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

interface ContactBucket {
    key: string;
    label: string;
    order: number;
}

/** When the lead was last in touch; a lead nobody has contacted counts from when it came in. */
export function lastContactAt(lead: Lead): string {
    return lead.last_contacted_at ?? lead.submitted_at ?? lead.created_at;
}

/**
 * Groups a lead by time since contact: one bucket per day up to 7 days, then one per week
 * ("Over 1 week" is 8–14 days) up to 8 weeks, which also holds anything older.
 */
export function contactBucket(lead: Lead, now: Date = new Date()): ContactBucket {
    const days = Math.max(0, differenceInCalendarDays(now, parseISO(lastContactAt(lead))));

    if (days === 0) return { key: 'today', label: 'Today', order: 0 };
    if (days <= 7) return { key: `day-${days}`, label: days === 1 ? '1 day' : `${days} days`, order: days };

    const weeks = Math.min(8, Math.floor((days - 1) / 7));
    return { key: `week-${weeks}`, label: weeks === 1 ? 'Over 1 week' : `Over ${weeks} weeks`, order: 7 + weeks };
}

function useStoredToggle(key: string, initial: boolean) {
    const storageKey = 'crm.pipeline.' + key;
    const [open, setOpen] = useState(() => {
        try {
            const stored = window.localStorage.getItem(storageKey);
            return stored === null ? initial : stored === '1';
        } catch {
            return initial;
        }
    });

    const toggle = () => {
        const next = !open;
        setOpen(next);
        try {
            window.localStorage.setItem(storageKey, next ? '1' : '0');
        } catch {
            // Private browsing can refuse storage; the section still toggles for this visit.
        }
    };

    return [open, toggle] as const;
}

function Section({
    storageKey,
    title,
    count,
    defaultOpen,
    forceOpen,
    nested = false,
    children,
}: {
    storageKey: string;
    title: string;
    count: number;
    defaultOpen: boolean;
    forceOpen: boolean;
    nested?: boolean;
    children: ReactNode;
}) {
    const [stored, toggle] = useStoredToggle(storageKey, defaultOpen);
    const open = forceOpen || stored;
    const contentId = useId();

    return (
        <div className={cn(nested && 'bg-background/60 rounded-md border border-black/10 dark:border-white/10')}>
            <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                aria-controls={contentId}
                className={cn(
                    'hover:bg-background/70 flex w-full items-center gap-1.5 rounded-md text-left',
                    nested ? 'px-2 py-1.5 text-xs font-medium' : 'text-foreground px-1 py-1 text-xs font-semibold tracking-wide uppercase',
                )}
            >
                <ChevronRight className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-90')} />
                <span className="min-w-0 flex-1 truncate">{title}</span>
                <span className="bg-background text-muted-foreground rounded-full px-1.5 text-[11px] font-medium tabular-nums">{count}</span>
            </button>
            {open && (
                <div id={contentId} className={cn('space-y-2', nested ? 'px-1.5 pb-1.5' : 'pt-1')}>
                    {children}
                </div>
            )}
        </div>
    );
}

/**
 * The body of a column that tracks turns: Our turn grouped by time since contact,
 * then Their turn, then a Ghosted section that starts collapsed.
 */
export function TurnSections({
    stageId,
    leads,
    forceOpen,
    renderLead,
}: {
    stageId: number;
    leads: Lead[];
    /** Opens every section, so search and filter matches are never hidden. */
    forceOpen: boolean;
    renderLead: (lead: Lead) => ReactNode;
}) {
    const now = new Date();
    const oldestFirst = (a: Lead, b: Lead) => lastContactAt(a).localeCompare(lastContactAt(b));
    const ours = leads.filter((lead) => lead.turn !== 'theirs' && lead.turn !== 'ghosted');
    const theirs = leads.filter((lead) => lead.turn === 'theirs').sort(oldestFirst);
    const ghosted = leads.filter((lead) => lead.turn === 'ghosted').sort(oldestFirst);

    const buckets = new Map<string, ContactBucket & { leads: Lead[] }>();
    for (const lead of [...ours].sort(oldestFirst)) {
        const bucket = contactBucket(lead, now);
        if (!buckets.has(bucket.key)) buckets.set(bucket.key, { ...bucket, leads: [] });
        buckets.get(bucket.key)!.leads.push(lead);
    }
    const ourBuckets = [...buckets.values()].sort((a, b) => a.order - b.order);
    const empty = <p className="text-muted-foreground/70 px-1 text-xs">None</p>;
    const key = (section: string) => `stage-${stageId}.${section}`;

    return (
        <div className="space-y-3">
            <Section storageKey={key('ours')} title="Our turn" count={ours.length} defaultOpen forceOpen={forceOpen}>
                {ourBuckets.length === 0
                    ? empty
                    : ourBuckets.map((bucket) => (
                          <Section
                              key={bucket.key}
                              storageKey={key('ours.' + bucket.key)}
                              title={bucket.label}
                              count={bucket.leads.length}
                              defaultOpen={false}
                              forceOpen={forceOpen}
                              nested
                          >
                              {bucket.leads.map(renderLead)}
                          </Section>
                      ))}
            </Section>
            <Section storageKey={key('theirs')} title="Their turn" count={theirs.length} defaultOpen forceOpen={forceOpen}>
                {theirs.length === 0 ? empty : theirs.map(renderLead)}
            </Section>
            {ghosted.length > 0 && (
                <Section storageKey={key('ghosted')} title="Ghosted" count={ghosted.length} defaultOpen={false} forceOpen={forceOpen}>
                    {ghosted.map(renderLead)}
                </Section>
            )}
        </div>
    );
}
