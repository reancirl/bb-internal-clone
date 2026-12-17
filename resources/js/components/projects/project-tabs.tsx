import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { type SharedData } from '@/types';
import { type ProjectHeaderInfo, STATUS_VARIANT } from '@/types/projects';
import { Link, usePage } from '@inertiajs/react';
import { Calculator, Camera, ClipboardCheck, ClipboardList, LayoutDashboard, type LucideIcon, NotebookPen, PackageCheck, Wallet } from 'lucide-react';
import { type ReactNode } from 'react';

export type ProjectTab = 'overview' | 'photos' | 'daily-logs' | 'tasks' | 'estimate' | 'budget' | 'purchase-orders' | 'selections';

const TABS: { key: ProjectTab; label: string; route: string; icon: LucideIcon; adminOnly?: boolean }[] = [
    { key: 'overview', label: 'Overview', route: 'projects.show', icon: LayoutDashboard },
    { key: 'photos', label: 'Photos', route: 'projects.photos', icon: Camera },
    { key: 'daily-logs', label: 'Daily Logs', route: 'projects.daily-logs', icon: NotebookPen },
    { key: 'tasks', label: 'Tasks', route: 'tasks.index', icon: ClipboardCheck },
    { key: 'estimate', label: 'Estimate', route: 'projects.estimate', icon: Calculator },
    { key: 'budget', label: 'Budget', route: 'budget.index', icon: Wallet, adminOnly: true },
    { key: 'purchase-orders', label: 'POs', route: 'purchase-orders.index', icon: PackageCheck, adminOnly: true },
    { key: 'selections', label: 'Selections', route: 'selections.index', icon: ClipboardList },
];

/**
 * The tabs shared by every page of a project. Budget and POs are
 * office-only, matching their routes.
 *
 * Below `xl` the strip does not fit beside the sidebar and hid the last tabs off-screen, so those
 * widths get a grid of large tiles with every section visible (UX-010). From `xl` the underlined
 * strip returns; it wraps rather than scrolls, so no tab is ever out of sight.
 */
export function ProjectTabs({ projectId, active, className }: { projectId: number; active: ProjectTab; className?: string }) {
    const { auth } = usePage<SharedData>().props;
    const isAdmin = auth.user.role === 'admin';
    const tabs = TABS.filter((t) => isAdmin || !t.adminOnly);

    return (
        <nav aria-label="Project sections" className={className}>
            <ul className={cn('grid gap-2 xl:hidden', tabs.length > 6 ? 'grid-cols-4 lg:grid-cols-8' : 'grid-cols-3 md:grid-cols-6')}>
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = tab.key === active;
                    return (
                        <li key={tab.key} className="flex">
                            <Link
                                href={route(tab.route, projectId)}
                                prefetch
                                aria-current={isActive ? 'page' : undefined}
                                className={cn(
                                    'flex min-h-16 flex-1 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center text-xs leading-tight font-medium transition-colors',
                                    isActive
                                        ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                                        : 'bg-card text-foreground hover:bg-muted active:bg-muted',
                                )}
                            >
                                <Icon className="size-5" aria-hidden />
                                {tab.label}
                            </Link>
                        </li>
                    );
                })}
            </ul>
            <div className="-mx-6 hidden border-b px-6 xl:block">
                <ul className="flex flex-wrap gap-1">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        const isActive = tab.key === active;
                        return (
                            <li key={tab.key}>
                                <Link
                                    href={route(tab.route, projectId)}
                                    prefetch
                                    aria-current={isActive ? 'page' : undefined}
                                    className={cn(
                                        '-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
                                        isActive
                                            ? 'border-primary text-foreground'
                                            : 'text-muted-foreground hover:text-foreground hover:border-border border-transparent',
                                    )}
                                >
                                    <Icon className="h-4 w-4" />
                                    {tab.label}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </nav>
    );
}

/**
 * Project name, status and client line above the tabs. `actions` sits on the
 * right of the name row.
 */
export function ProjectHeader({ project, active, actions }: { project: ProjectHeaderInfo; active: ProjectTab; actions?: ReactNode }) {
    return (
        <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-foreground text-2xl font-semibold">{project.name}</h1>
                        {project.status && (
                            <Badge variant={STATUS_VARIANT[project.status]} className="capitalize">
                                {project.status}
                            </Badge>
                        )}
                    </div>
                    <p className="text-muted-foreground text-sm">
                        {project.client_name ?? 'No client'}
                        {project.address ? ` · ${project.address}` : ''}
                    </p>
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            </div>
            <ProjectTabs projectId={project.id} active={active} />
        </div>
    );
}
