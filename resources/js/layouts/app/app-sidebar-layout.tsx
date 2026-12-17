import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { FlashToaster } from '@/components/buffalobuilt/flash-toaster';
import { MobileBottomNav } from '@/components/buffalobuilt/mobile-bottom-nav';
import { type BreadcrumbItem } from '@/types';

interface AppSidebarLayoutProps {
    children: React.ReactNode;
    breadcrumbs?: BreadcrumbItem[];
    headerAction?: React.ReactNode;
    fitViewport?: boolean;
}

export default function AppSidebarLayout({ children, breadcrumbs = [], headerAction, fitViewport = false }: AppSidebarLayoutProps) {
    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className={
                    fitViewport
                        ? 'h-dvh min-h-0 min-w-0 overflow-hidden peer-data-[variant=inset]:min-h-0 md:peer-data-[variant=inset]:h-[calc(100dvh-1rem)]'
                        : undefined
                }
            >
                <AppSidebarHeader breadcrumbs={breadcrumbs} headerAction={headerAction} />
                {children}
            </AppContent>
            <MobileBottomNav />
            <FlashToaster />
        </AppShell>
    );
}
