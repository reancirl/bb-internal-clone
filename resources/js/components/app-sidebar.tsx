import { NavCms } from '@/components/nav-cms';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { type NavItem, type SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { FolderKanban, Kanban, LayoutGrid, ListTodo, Newspaper, PieChart, ShieldCheck, UserPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import AppLogo from './app-logo';

const operationsNav: NavItem[] = [
    { title: 'Dashboard', url: '/dashboard', icon: LayoutGrid },
    { title: 'Leads', url: '/leads', icon: UserPlus },
    { title: 'Projects', url: '/projects', icon: FolderKanban },
    // Hidden features (re-enable when needed):
    // { title: 'Time Card', url: '/time-card', icon: Clock },
    // { title: 'Daily Logs', url: '/daily-logs', icon: NotebookPen },
    // { title: 'Calendar', url: '/calendar', icon: Calendar },
    // { title: 'Jobs', url: '/jobs', icon: Briefcase },
    // { title: 'Price Book', url: '/price-book', icon: Book },
    // { title: 'Trade Partners', url: '/trade-partners', icon: Users },
    // { title: 'Vendors', url: '/vendors', icon: Store },
];

const adminNav: NavItem[] = [
    { title: 'Admin Dashboard', url: '/admin/dashboard', icon: ShieldCheck },
    { title: 'CRM Pipeline', url: '/admin/leads', icon: Kanban },
    { title: 'Pipeline Analytics', url: '/admin/leads/analytics', icon: PieChart },
    { title: 'Dev Board', url: '/admin/dev-board', icon: ListTodo },
    { title: 'Blog', url: '/admin/blog', icon: Newspaper },
    // Hidden features (re-enable when needed):
    // { title: 'Proposals', url: '/admin/proposals', icon: FileText },
    // { title: 'Sub Bids', url: '/admin/bids', icon: Gavel },
    // { title: 'Decision Catalog', url: '/admin/decision-catalog', icon: ClipboardList },
    // { title: 'Rates', url: '/admin/rates', icon: DollarSign },
    // { title: 'Employees', url: '/admin/employees', icon: Users },
    // { title: 'Reports', url: '/admin/reports', icon: BarChart3 },
];

function NavSection({ label, items, children }: { label: string; items: NavItem[]; children?: ReactNode }) {
    const page = usePage();
    const pathname = page.url.split(/[?#]/)[0];
    const activeItem = items
        .filter((item) => item.isActive ?? (pathname === item.url || pathname.startsWith(`${item.url}/`)))
        .sort((a, b) => b.url.length - a.url.length)[0];
    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton asChild isActive={activeItem?.url === item.url} tooltip={item.title}>
                            <Link href={item.url} prefetch aria-current={activeItem?.url === item.url ? 'page' : undefined}>
                                {item.icon && <item.icon />}
                                <span>{item.title}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
                {children}
            </SidebarMenu>
        </SidebarGroup>
    );
}

export function AppSidebar() {
    const {
        props: { auth },
        url,
    } = usePage<SharedData>();
    const isAdmin = auth?.user?.role === 'admin';
    const pathname = url.split(/[?#]/)[0];
    // The shared media library belongs to Website CMS even though its existing URL uses /blog.
    const adminItems = adminNav.map((item) =>
        item.url === '/admin/blog' ? { ...item, isActive: pathname === '/admin/blog' || pathname.startsWith('/admin/blog/posts/') } : item,
    );

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavSection label="Operations" items={operationsNav} />
                {isAdmin && (
                    <NavSection label="Admin" items={adminItems}>
                        <NavCms key={url.split(/[?#]/)[0]} />
                    </NavSection>
                )}
            </SidebarContent>

            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
