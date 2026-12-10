import { Button } from '@/components/ui/button';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Previous / Next button for a simple paginator; disabled when there is no page that way. */
export function PageLink({ href, label, icon }: { href: string | null; label: string; icon: 'prev' | 'next' }) {
    const content = (
        <>
            {icon === 'prev' && <ChevronLeft className="h-4 w-4" />}
            {label}
            {icon === 'next' && <ChevronRight className="h-4 w-4" />}
        </>
    );

    return href ? (
        <Button variant="outline" size="sm" className="gap-1" asChild>
            <Link href={href} preserveScroll>
                {content}
            </Link>
        </Button>
    ) : (
        <Button variant="outline" size="sm" className="gap-1" disabled>
            {content}
        </Button>
    );
}
