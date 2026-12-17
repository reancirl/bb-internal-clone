import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';
import { Link, usePage } from '@inertiajs/react';
import { FolderKanban, LayoutGrid, Menu, UserPlus, type LucideIcon } from 'lucide-react';

type BottomNavItem = { title: string; routeName: string; icon: LucideIcon };

// Crew can reach every page they use from these three; Menu opens the full menu for the rest.
const items: BottomNavItem[] = [
    { title: 'Home', routeName: 'dashboard', icon: LayoutGrid },
    { title: 'Leads', routeName: 'leads.index', icon: UserPlus },
    { title: 'Projects', routeName: 'projects.index', icon: FolderKanban },
];

const itemClass =
    'flex flex-1 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * Bottom tab bar shown on phones only (below `md`). The page content, the feedback button and
 * full-height boards make room for it through `--bottom-nav-offset` (see app.css).
 */
export function MobileBottomNav() {
    const { url } = usePage();
    const { openMobile, setOpenMobile } = useSidebar();
    const pathname = url.split(/[?#]/)[0];
    const isOn = (routeName: string) => {
        const base = new URL(route(routeName)).pathname;
        return pathname === base || pathname.startsWith(`${base}/`);
    };
    const activeIndex = items.findIndex((item) => isOn(item.routeName));
    const menuActive = openMobile || activeIndex === -1;

    return (
        <nav
            data-mobile-bottom-nav
            aria-label="Main"
            className="bg-background/95 supports-[backdrop-filter]:bg-background/85 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_8px_rgba(15,23,42,0.06)] backdrop-blur md:hidden"
        >
            <ul className="mx-auto flex h-16 max-w-md items-stretch gap-1 px-2 py-1">
                {items.map((item, index) => {
                    const active = !openMobile && index === activeIndex;
                    return (
                        <li key={item.routeName} className="flex flex-1">
                            <Link
                                href={route(item.routeName)}
                                prefetch
                                aria-current={active ? 'page' : undefined}
                                className={cn(itemClass, active ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground')}
                            >
                                <item.icon className="size-6" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                                {item.title}
                            </Link>
                        </li>
                    );
                })}
                <li className="flex flex-1">
                    <button
                        type="button"
                        onClick={() => setOpenMobile(!openMobile)}
                        aria-expanded={openMobile}
                        aria-haspopup="dialog"
                        className={cn(itemClass, menuActive ? 'text-primary bg-primary/10' : 'text-muted-foreground hover:text-foreground')}
                    >
                        <Menu className="size-6" strokeWidth={menuActive ? 2.25 : 1.75} aria-hidden />
                        Menu
                    </button>
                </li>
            </ul>
        </nav>
    );
}
