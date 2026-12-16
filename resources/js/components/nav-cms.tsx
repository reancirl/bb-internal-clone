import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { SidebarMenuButton, SidebarMenuItem, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, useSidebar } from '@/components/ui/sidebar';
import type { NavItem, SharedData } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import { Activity, ChevronRight, Globe, House, Images, LayoutTemplate, Settings2 } from 'lucide-react';
import { useState } from 'react';

const cmsItems: NavItem[] = [
    { title: 'Pages', url: '/admin/site-pages', icon: LayoutTemplate },
    { title: 'Home Models', url: '/admin/home-models', icon: House },
    { title: 'Media Library', url: '/admin/blog/media', icon: Images },
    { title: 'Site Settings', url: '/admin/website-settings', icon: Settings2 },
    { title: 'Publishing Activity', url: '/admin/cms/activity', icon: Activity },
];

export function NavCms() {
    const { url, props } = usePage<SharedData>();
    const pathname = url.split(/[?#]/)[0];
    const editedPage = props.page as { path?: string } | undefined;
    // Site Settings redirects to a page editor; keep its own menu entry selected there.
    const activeItem =
        editedPage?.path === '/website-settings'
            ? cmsItems.find((item) => item.url === '/admin/website-settings')
            : cmsItems.filter((item) => pathname === item.url || pathname.startsWith(`${item.url}/`)).sort((a, b) => b.url.length - a.url.length)[0];
    const [expanded, setExpanded] = useState(true);
    const { state, isMobile, setOpen, setOpenMobile } = useSidebar();

    const toggle = (next: boolean) => {
        if (state === 'collapsed' && !isMobile) {
            setOpen(true);
            setExpanded(true);
        } else {
            setExpanded(next);
        }
    };

    return (
        <Collapsible asChild open={expanded} onOpenChange={toggle}>
            <SidebarMenuItem className="group/cms">
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip="Website CMS" isActive={!!activeItem}>
                        <Globe />
                        <span>Website CMS</span>
                        <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/cms:rotate-90" />
                    </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <SidebarMenuSub aria-label="Website CMS">
                        {cmsItems.map((item) => (
                            <SidebarMenuSubItem key={item.url}>
                                <SidebarMenuSubButton asChild isActive={activeItem?.url === item.url}>
                                    <Link
                                        href={item.url}
                                        prefetch
                                        aria-current={activeItem?.url === item.url ? 'page' : undefined}
                                        onClick={() => setOpenMobile(false)}
                                    >
                                        {item.icon && <item.icon />}
                                        <span>{item.title}</span>
                                    </Link>
                                </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                        ))}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}
