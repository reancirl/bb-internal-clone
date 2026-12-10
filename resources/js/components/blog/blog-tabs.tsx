import { cn } from '@/lib/utils';
import { Link } from '@inertiajs/react';

/** Switches between the two blog admin screens. */
export function BlogTabs({ current }: { current: 'posts' | 'media' }) {
    const tabs = [
        { key: 'posts', label: 'Posts', href: route('admin.blog.posts.index') },
        { key: 'media', label: 'Media library', href: route('admin.blog.media.index') },
    ] as const;

    return (
        <nav className="flex gap-1 border-b" aria-label="Blog sections">
            {tabs.map((tab) => (
                <Link
                    key={tab.key}
                    href={tab.href}
                    prefetch
                    aria-current={current === tab.key ? 'page' : undefined}
                    className={cn(
                        '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                        current === tab.key ? 'border-primary text-foreground' : 'text-muted-foreground hover:text-foreground border-transparent',
                    )}
                >
                    {tab.label}
                </Link>
            ))}
        </nav>
    );
}
