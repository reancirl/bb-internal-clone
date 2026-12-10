import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { type ReactNode } from 'react';

/** A titled card in the post editor's sidebar. */
export function SideCard({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold">{title}</h2>
            {children}
        </Card>
    );
}

/** "42/70" under a length-limited field; turns amber near the limit. */
export function CharacterCounter({ value, max }: { value: string; max: number }) {
    return (
        <span className={cn('text-xs tabular-nums', value.length > max * 0.9 ? 'text-amber-600' : 'text-muted-foreground')}>
            {value.length}/{max}
        </span>
    );
}
