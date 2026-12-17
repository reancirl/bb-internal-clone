import { Breadcrumbs } from '@/components/breadcrumbs';
// import { ClockInOutButton } from '@/components/buffalobuilt/clock-in-out-button';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { type BreadcrumbItem as BreadcrumbItemType } from '@/types';

interface AppSidebarHeaderProps {
    breadcrumbs?: BreadcrumbItemType[];
    headerAction?: React.ReactNode;
}

export function AppSidebarHeader({ breadcrumbs = [], headerAction }: AppSidebarHeaderProps) {
    return (
        <header className="border-sidebar-border/50 flex h-16 shrink-0 items-center gap-2 border-b px-4 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
            <div className="flex min-w-0 flex-1 items-center gap-2">
                {/* Phones open the menu from More in the bottom bar (MobileBottomNav), so the icon is desktop-only. */}
                <SidebarTrigger className="-ml-1 hidden md:inline-flex" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <div className="flex items-center gap-2">
                {headerAction}
                {/* <ClockInOutButton /> */}
            </div>
        </header>
    );
}
