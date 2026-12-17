import { ActivityTimeline } from '@/components/leads/activity-timeline';
import { PriorityBadge } from '@/components/leads/priority-badge';
import { QuickActionModal } from '@/components/leads/quick-action-modal';
import { StatusPill } from '@/components/leads/status-pill';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { correspondingStage, CrmUser, type FunnelStages, LEAD_FUNNELS, Lead, LeadActivity, type LeadFunnel } from '@/types/crm';
import { Head, Link, router } from '@inertiajs/react';
import { format, parseISO } from 'date-fns';
import {
    ArrowLeft,
    Calendar,
    CalendarCheck,
    DollarSign,
    FileText,
    Mail,
    MapPin,
    Phone,
    PhoneCall,
    Plus,
    Send,
    User,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

interface LeadShowProps {
    lead: Lead;
    activities: LeadActivity[];
    users: CrmUser[];
    funnelStages: FunnelStages;
}

export default function LeadShow({ lead, activities, users, funnelStages }: LeadShowProps) {
    const [destination, setDestination] = useState<LeadFunnel | null>(null);
    const [modalOpen, setModalOpen] = useState(false);

    const assignedUser = users.find((u) => u.id === lead.assigned_to_user_id);
    const pipelineHref = lead.funnel === 'cornerstone' ? '/admin/leads?funnel=cornerstone' : '/admin/leads';
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'CRM Pipeline', href: pipelineHref },
    ];

    const moveFunnel = (funnel: LeadFunnel, stageId: number) => {

        router.patch(
            `/admin/leads/${lead.id}`,
            { funnel, lead_stage_id: stageId },
            {
                preserveScroll: true,
                onError: () => toast.error('Could not move this lead.'),
                onSuccess: () => setDestination(null),
            },
        );
    };

    const handleSaveActivity = (activity: Omit<LeadActivity, 'id' | 'lead_id' | 'created_by' | 'created_at'>) => {
        // Success toast comes from the server flash via <FlashToaster />.
        router.post(`/admin/leads/${lead.id}/activities`, activity, {
            preserveScroll: true,
            onError: () => toast.error('Could not log activity.'),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`${lead.first_name} ${lead.last_name}`} />

            <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <Link href={pipelineHref}>
                            <Button variant="outline" size="icon">
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-foreground text-2xl font-semibold">
                                {lead.first_name} {lead.last_name}
                            </h1>
                            <div className="mt-2 flex items-center gap-2">
                                <StatusPill status={lead.status} label={lead.stage?.label} />
                                <PriorityBadge priority={lead.priority} />
                            </div>
                        </div>
                    </div>

                    {/* Two by two on phones, one row that wraps on wider screens (UX-011). */}
                    <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
                        <Button variant="outline" onClick={() => setModalOpen(true)}>
                            <PhoneCall className="mr-2 h-4 w-4" />
                            Log Call
                        </Button>
                        <Button variant="outline" onClick={() => setModalOpen(true)}>
                            <Send className="mr-2 h-4 w-4" />
                            Log Email
                        </Button>
                        <Button variant="outline" onClick={() => setModalOpen(true)}>
                            <CalendarCheck className="mr-2 h-4 w-4" />
                            Log Meeting
                        </Button>
                        <Button onClick={() => setModalOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Add Note
                        </Button>
                    </div>
                </div>

                {/* Two Column Layout */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                    {/* Left Column - Lead Info */}
                    <div className="space-y-6 lg:col-span-1">
                        <Card>
                            <CardHeader>
                                <CardTitle>Funnel</CardTitle>
                                <CardDescription>Move this lead to another funnel or column.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <Select value={destination ?? lead.funnel} onValueChange={(funnel: LeadFunnel) => {
                                    if (funnel === lead.funnel) {
                                        setDestination(null);
                                        return;
                                    }
                                    const stage = correspondingStage(lead, funnelStages[lead.funnel], funnelStages[funnel]);
                                    if (stage) moveFunnel(funnel, stage.id);
                                    else setDestination(funnel);
                                }}>
                                    <SelectTrigger id="lead-funnel">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {LEAD_FUNNELS.map((item) => (
                                            <SelectItem key={item.value} value={item.value}>
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={destination ? '' : String(lead.lead_stage_id ?? '')} onValueChange={(id) => moveFunnel(destination ?? lead.funnel, Number(id))}>
                                    <SelectTrigger aria-label="Column"><SelectValue placeholder="Choose a destination column" /></SelectTrigger>
                                    <SelectContent>
                                        {funnelStages[destination ?? lead.funnel].map((stage) => (
                                            <SelectItem key={stage.id} value={String(stage.id)}>{stage.label}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Contact Information</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <Mail className="text-muted-foreground mt-0.5 h-5 w-5" />
                                    <div>
                                        <p className="text-sm font-medium">Email</p>
                                        <a href={`mailto:${lead.email}`} className="text-sm text-blue-600 hover:underline dark:text-blue-400">
                                            {lead.email}
                                        </a>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <Phone className="text-muted-foreground mt-0.5 h-5 w-5" />
                                    <div>
                                        <p className="text-sm font-medium">Phone</p>
                                        <a href={`tel:${lead.phone}`} className="text-sm text-blue-600 hover:underline dark:text-blue-400">
                                            {lead.phone}
                                        </a>
                                    </div>
                                </div>

                                {lead.build_location && (
                                    <div className="flex items-start gap-3">
                                        <MapPin className="text-muted-foreground mt-0.5 h-5 w-5" />
                                        <div>
                                            <p className="text-sm font-medium">Location</p>
                                            <p className="text-muted-foreground text-sm">{lead.build_location}</p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Project Details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {lead.project_details && (
                                    <div>
                                        <p className="mb-1 text-sm font-medium">Description</p>
                                        <p className="text-muted-foreground text-sm">{lead.project_details}</p>
                                    </div>
                                )}

                                {lead.estimated_value_cents !== null && (
                                    <div className="flex items-center gap-3">
                                        <DollarSign className="text-muted-foreground h-5 w-5" />
                                        <div>
                                            <p className="text-sm font-medium">Estimated Value</p>
                                            <p className="text-lg font-bold text-green-700 dark:text-green-400">
                                                ${(lead.estimated_value_cents / 100).toLocaleString()}
                                            </p>
                                        </div>
                                    </div>
                                )}

                                <div className="flex items-center gap-3">
                                    <Calendar className="text-muted-foreground h-5 w-5" />
                                    <div>
                                        <p className="text-sm font-medium">Lead Source</p>
                                        <p className="text-muted-foreground text-sm capitalize">{lead.source.replace('_', ' ')}</p>
                                    </div>
                                </div>

                                {assignedUser && (
                                    <div className="flex items-center gap-3">
                                        <User className="text-muted-foreground h-5 w-5" />
                                        <div>
                                            <p className="text-sm font-medium">Assigned To</p>
                                            <p className="text-muted-foreground text-sm">{assignedUser.name}</p>
                                        </div>
                                    </div>
                                )}

                                {lead.next_follow_up_date && (
                                    <div className="flex items-center gap-3">
                                        <Calendar className="text-muted-foreground h-5 w-5" />
                                        <div>
                                            <p className="text-sm font-medium">Next Follow-up</p>
                                            <p className="text-muted-foreground text-sm">
                                                {format(parseISO(lead.next_follow_up_date), 'MMMM d, yyyy')}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {lead.status === 'lost' && lead.lost_reason && (
                            <Card className="border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30">
                                <CardHeader>
                                    <CardTitle className="text-red-900 dark:text-red-200">Lost Reason</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-red-800 dark:text-red-300">{lead.lost_reason}</p>
                                </CardContent>
                            </Card>
                        )}

                        {lead.status === 'won' && lead.won_at && (
                            <Card className="border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/30">
                                <CardHeader>
                                    <CardTitle className="text-green-900 dark:text-green-200">Won!</CardTitle>
                                    <CardDescription className="text-green-700 dark:text-green-300">
                                        {format(parseISO(lead.won_at), 'MMMM d, yyyy')}
                                    </CardDescription>
                                </CardHeader>
                                {/* Hidden while Projects feature is disabled:
                                <CardContent>
                                    {lead.converted_project_id ? (
                                        <Button className="w-full" variant="outline" asChild>
                                            <Link href={`/projects/${lead.converted_project_id}`}>
                                                <ExternalLink className="mr-2 h-4 w-4" />
                                                View Project
                                            </Link>
                                        </Button>
                                    ) : (
                                        <Button className="w-full" asChild>
                                            <Link href={`/admin/leads/${lead.id}/convert`}>
                                                <Plus className="mr-2 h-4 w-4" />
                                                Convert to Project
                                            </Link>
                                        </Button>
                                    )}
                                </CardContent>
                                */}
                            </Card>
                        )}
                    </div>

                    {/* Right Column - Activity Timeline */}
                    <div className="lg:col-span-2">
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <CardTitle>Activity Timeline</CardTitle>
                                        <CardDescription>
                                            {activities.length} {activities.length === 1 ? 'activity' : 'activities'}
                                        </CardDescription>
                                    </div>
                                    <Button variant="outline" onClick={() => setModalOpen(true)}>
                                        <FileText className="mr-2 h-4 w-4" />
                                        Log Activity
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <ActivityTimeline activities={activities} />
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>

            {/* Quick Action Modal */}
            <QuickActionModal
                open={modalOpen}
                onOpenChange={setModalOpen}
                onSave={handleSaveActivity}
                leadName={`${lead.first_name} ${lead.last_name}`}
            />
        </AppLayout>
    );
}
