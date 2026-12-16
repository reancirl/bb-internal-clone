/**
 * Date helpers for calendar days sent by the server as YYYY-MM-DD. The parts
 * are read directly so the day never shifts with the browser's time zone.
 */

function toLocalDate(day: string): Date {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** "Mon, Aug 10, 2026" */
export function formatDay(day: string): string {
    return toLocalDate(day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

/** "Aug 10, 2026" */
export function formatShortDay(day: string): string {
    return toLocalDate(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Today in the browser's time zone, as YYYY-MM-DD. */
export function todayISO(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Whole days from `day` until today (0 = today). */
export function daysAgo(day: string): number {
    const today = toLocalDate(todayISO());
    return Math.round((today.getTime() - toLocalDate(day).getTime()) / 86_400_000);
}
