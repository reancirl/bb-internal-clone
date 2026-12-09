import { useEffect, useState, type CSSProperties } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { columnTint } from '@/lib/column-colors';
import { Lead, NewLead, CrmUser, LEAD_FUNNELS, type LeadFunnel, type LeadStage, type FunnelStages, type LeadTurn } from '@/types/crm';
import { LeadCard } from '@/components/leads/lead-card';
import { TurnSections } from '@/components/leads/turn-sections';
import { StageSettings, type ColumnAction } from '@/components/leads/stage-settings';
import { LeadFormModal } from '@/components/leads/lead-form-modal';
import {
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem } from '@/types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Search, Plus, BarChart3, GripVertical, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const breadcrumbs: BreadcrumbItem[] = [
  { title: 'Dashboard', href: '/dashboard' },
  { title: 'CRM Pipeline', href: '/admin/leads' },
];

const columnId = (id: number) => 'stage-' + id;

const columnCollision: CollisionDetection = (args) => {
  // A dragged column targets the column under the pointer, the same way a dragged lead does.
  if (typeof args.active.id === 'string') {
    const droppableContainers = args.droppableContainers.filter((container) => typeof container.id === 'string');
    const hits = pointerWithin({ ...args, droppableContainers });
    return hits.length > 0 ? hits : rectIntersection({ ...args, droppableContainers });
  }

  const droppableContainers = args.droppableContainers.filter((container) => container.id !== args.active.id);
  const hits = pointerWithin({ ...args, droppableContainers });
  const collisions = hits.length > 0 ? hits : rectIntersection({ ...args, droppableContainers });
  const column = collisions.find((hit) => typeof hit.id === 'string' && hit.id.startsWith('stage-'));
  if (!column) return collisions;
  return [column, ...collisions.filter((hit) => hit.id !== column.id)];
};

interface LeadsIndexProps {
  leads: Lead[];
  users: CrmUser[];
  funnel: LeadFunnel;
  funnelStages: FunnelStages;
  archivedStages: LeadStage[];
}

export default function LeadsIndex({ leads: serverLeads, users, funnel, funnelStages, archivedStages }: LeadsIndexProps) {
  // A dropped column takes its new place at once: this order overrides the server's until fresh
  // props arrive (or the save fails), so the board never waits on the round-trip.
  const [pendingOrder, setPendingOrder] = useState<number[] | null>(null);
  useEffect(() => setPendingOrder(null), [funnelStages, funnel]);
  const serverStages = funnelStages[funnel];
  const stages = pendingOrder
    ? pendingOrder.map((id) => serverStages.find((stage) => stage.id === id)).filter((stage): stage is LeadStage => stage !== undefined)
    : serverStages;
  // Local copy so drag-and-drop updates instantly; re-synced whenever the
  // server sends fresh props (after a patch/post round-trip).
  const [leads, setLeads] = useState<Lead[]>(serverLeads);
  useEffect(() => setLeads(serverLeads), [serverLeads]);

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [assignedFilter, setAssignedFilter] = useState<string>('all');
  const [activeDragId, setActiveDragId] = useState<number | null>(null);
  const [activeColumnStageId, setActiveColumnStageId] = useState<number | null>(null);
  // What the last drag moved. Kept after the drop, because DragOverlay reads its dropAnimation then.
  const [lastDragKind, setLastDragKind] = useState<'lead' | 'column'>('lead');
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const [columnAction, setColumnAction] = useState<ColumnAction | null>(null);
  const [moveLead, setMoveLead] = useState<Lead | null>(null);
  const [reordering, setReordering] = useState(false);
  const [editLead, setEditLead] = useState<Lead | null>(null);
  const [pendingLost, setPendingLost] = useState<{ lead: Lead; stage: LeadStage; destination: LeadFunnel } | null>(null);
  const [savingLead, setSavingLead] = useState(false);

  // Require 8px of movement before a drag starts, so plain clicks reach the
  // card (open the edit modal) instead of being captured by the drag sensor.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const clearFilters = () => {
    setSearch('');
    setPriorityFilter('all');
    setAssignedFilter('all');
  };

  const filteredLeads = leads.filter((lead) => {
    if (priorityFilter !== 'all' && lead.priority !== priorityFilter) return false;
    if (assignedFilter === 'unassigned' && lead.assigned_to_user_id !== null) return false;
    if (
      assignedFilter !== 'all' &&
      assignedFilter !== 'unassigned' &&
      lead.assigned_to_user_id !== parseInt(assignedFilter)
    )
      return false;
    if (search) {
      const searchLower = search.toLowerCase();
      return (
        lead.first_name.toLowerCase().includes(searchLower) ||
        lead.last_name.toLowerCase().includes(searchLower) ||
        lead.email.toLowerCase().includes(searchLower) ||
        lead.phone.includes(search)
      );
    }
    return true;
  });

  // Success toasts come from the server flash via <FlashToaster />; only
  // failures are toasted manually here.
  const updateLeadStatus = (
    leadId: number,
    stage: LeadStage,
    destination: LeadFunnel,
    extra: Record<string, string | null> = {},
  ) => {
    const previous = leads;
    setLeads((prev) =>
      destination === funnel
        ? prev.map((lead) => lead.id === leadId ? { ...lead, status: stage.reporting_status, lead_stage_id: stage.id } : lead)
        : prev.filter((lead) => lead.id !== leadId),
    );

    router.patch(
      `/admin/leads/${leadId}`,
      { funnel: destination, lead_stage_id: stage.id, ...extra },
      {
        preserveScroll: true,
        onError: () => {
          setLeads(previous);
          toast.error('Could not move lead.');
        },
      },
    );
  };

  // Assignee and turn changes apply on the board at once and roll back if the server refuses.
  const patchLead = (lead: Lead, changes: Partial<Lead>, payload: Record<string, string | number | null>, error: string) => {
    const previous = leads;
    setLeads((prev) => prev.map((item) => (item.id === lead.id ? { ...item, ...changes } : item)));
    router.patch(route('admin.leads.update', lead.id), payload, {
      preserveScroll: true,
      onError: () => {
        setLeads(previous);
        toast.error(error);
      },
    });
  };

  const assignLead = (lead: Lead, userId: number | null) => {
    if (lead.assigned_to_user_id === userId) return;
    patchLead(lead, { assigned_to_user_id: userId }, { assigned_to_user_id: userId }, 'Could not assign lead.');
  };

  const changeTurn = (lead: Lead, turn: LeadTurn) => {
    if (lead.turn === turn) return;
    // Handing the turn to either side counts as contact, matching LeadController@update.
    const contact = turn === 'ghosted' ? {} : { last_contacted_at: new Date().toISOString() };
    patchLead(lead, { turn, ...contact }, { turn }, 'Could not update the lead.');
  };

  // Create when no lead is being edited, update otherwise. The modal closes
  // only once the server confirms — on validation errors it stays open with
  // the typed values and shows the field errors.
  const saveLead = (data: NewLead) => {
    const options = {
      preserveScroll: true,
      onStart: () => setSavingLead(true),
      onFinish: () => setSavingLead(false),
      onSuccess: () => {
        setNewLeadOpen(false);
        setEditLead(null);
      },
    };

    if (editLead) {
      router.patch(`/admin/leads/${editLead.id}`, data as Record<string, any>, options);
    } else {
      router.post('/admin/leads', data as Record<string, any>, options);
    }
  };

  const deleteLead = () => {
    if (!editLead) return;
    router.delete(`/admin/leads/${editLead.id}`, {
      preserveScroll: true,
      onStart: () => setSavingLead(true),
      onFinish: () => setSavingLead(false),
      onSuccess: () => setEditLead(null),
      onError: () => toast.error('Could not delete lead.'),
    });
  };

  const resolveTargetStage = (overId: string | number | null) => {
    const stageId = typeof overId === 'string'
      ? Number(overId.replace('stage-', ''))
      : leads.find((lead) => lead.id === overId)?.lead_stage_id;
    return stages.find((stage) => stage.id === stageId);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { id } = event.active;
    setActiveDragId(typeof id === 'number' ? id : null);
    setActiveColumnStageId(typeof id === 'string' ? Number(id.replace('stage-', '')) : null);
    setLastDragKind(typeof id === 'string' ? 'column' : 'lead');
  };

  const handleDragOver = (event: DragOverEvent) => {
    setDropTarget(resolveTargetStage(event.over?.id ?? null)?.id ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);
    setActiveColumnStageId(null);
    setDropTarget(null);

    if (typeof active.id === 'string') {
      const ids = stages.map((stage) => columnId(stage.id));
      const from = ids.indexOf(active.id);
      const to = ids.indexOf(String(over?.id));
      if (from < 0 || to < 0 || from === to || reordering) return;
      const order = arrayMove(stages.map((stage) => stage.id), from, to);
      setPendingOrder(order);
      // Toast at drop time, not when the server answers; the endpoint sends no flash.
      toast.success('Columns reordered.');
      setReordering(true);
      router.patch(route('admin.lead-stages.reorder'), { funnel, stage_ids: order }, {
        preserveScroll: true,
        onFinish: () => setReordering(false),
        onError: (errors) => {
          setPendingOrder(null);
          toast.error(errors.stage_ids ?? 'Could not reorder columns.');
        },
      });
      return;
    }

    const stage = resolveTargetStage(over?.id ?? null);
    const lead = leads.find((item) => item.id === active.id);
    if (stage && lead) requestMove(lead, stage, funnel);
  };

  const requestMove = (lead: Lead, stage: LeadStage, destination: LeadFunnel) => {
    setMoveLead(null);
    if (lead.lead_stage_id === stage.id) return;
    if (stage.reporting_status === 'lost' && lead.status !== 'lost') {
      setPendingLost({ lead, stage, destination });
      return;
    }
    updateLeadStatus(lead.id, stage, destination);
  };

  const handleDragCancel = () => {
    setActiveDragId(null);
    setActiveColumnStageId(null);
    setDropTarget(null);
  };

  const activeLead = leads.find((lead) => lead.id === activeDragId);
  const activeColumnStage = stages.find((stage) => stage.id === activeColumnStageId);

  return (
    <AppLayout breadcrumbs={breadcrumbs} fitViewport>
      <Head title="CRM Pipeline" />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-foreground text-2xl font-semibold">CRM Pipeline</h1>

          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => setColumnAction({ mode: 'add' })}>
              <Plus className="size-4" /> Add column
            </Button>
            <Button variant="outline" onClick={() => setColumnAction({ mode: 'manage' })}>
              <Settings2 className="size-4" /> Manage columns
            </Button>
            <Button variant="outline" asChild>
              <Link
                href={funnel === 'general' ? '/admin/leads/analytics' : `/admin/leads/analytics?funnel=${funnel}`}
                prefetch
              >
                <BarChart3 className="mr-2 h-4 w-4" />
                Analytics
              </Link>
            </Button>
            <Button onClick={() => setNewLeadOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Lead
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {LEAD_FUNNELS.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={funnel === item.value ? 'default' : 'outline'}
              onClick={() => {
                if (item.value === funnel) return;
                router.get(
                  '/admin/leads',
                  item.value === 'general' ? {} : { funnel: item.value },
                  { preserveScroll: true },
                );
              }}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="text-muted-foreground absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
            <Input
              placeholder="Search leads..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priorities</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={assignedFilter} onValueChange={setAssignedFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Assigned to" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Users</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {users.map((user) => (
                <SelectItem key={user.id} value={user.id.toString()}>
                  {user.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Kanban Board */}
        {filteredLeads.length === 0 && leads.length > 0 && (
          <div className="flex items-center gap-3 text-sm">
            No leads match your filters.
            <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
          </div>
        )}
          <DndContext
            sensors={sensors}
            collisionDetection={columnCollision}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain md:flex-row md:overflow-x-auto md:overflow-y-hidden md:pb-3">
              {stages.map((stage) => (
                <KanbanColumn
                  key={stage.id}
                  stage={stage}
                  leads={filteredLeads.filter((lead) => lead.lead_stage_id === stage.id)}
                  users={users}
                  isDropTarget={dropTarget === stage.id && (activeDragId !== null || (activeColumnStageId !== null && activeColumnStageId !== stage.id))}
                  leadDragging={activeDragId !== null}
                  onLeadClick={setEditLead}
                  onMoveLead={setMoveLead}
                  onAssignLead={assignLead}
                  onTurnChange={changeTurn}
                  filtersActive={search !== '' || priorityFilter !== 'all' || assignedFilter !== 'all'}
                  reordering={reordering}
                  canArchive={stages.length > 1}
                  onColumnAction={(mode) => setColumnAction({ mode, stage })}
                />
              ))}
              <Button variant="outline" className="shrink-0 border-dashed md:w-56" onClick={() => setColumnAction({ mode: 'add' })}>
                <Plus className="size-4" /> Add column
              </Button>
            </div>

            {/* Leads and columns both drag as a lifted copy that follows the pointer. */}
            {/* A dropped column is already in its new place, so its copy disappears instead of animating back. */}
            <DragOverlay dropAnimation={lastDragKind === 'column' ? null : undefined}>
              {activeLead && <LeadCard lead={activeLead} users={users} />}
              {activeColumnStage && (
                <ColumnPreview
                  stage={activeColumnStage}
                  leads={filteredLeads.filter((lead) => lead.lead_stage_id === activeColumnStage.id)}
                  users={users}
                />
              )}
            </DragOverlay>
          </DndContext>

        {columnAction && (
          <StageSettings action={columnAction} funnel={funnel} stages={stages}
            archivedStages={archivedStages}
            hasLeads={'stage' in columnAction && leads.some((lead) => lead.lead_stage_id === columnAction.stage.id)}
            onClose={() => setColumnAction(null)} />
        )}

        {moveLead && (
          <MoveLeadDialog lead={moveLead} funnelStages={funnelStages} onClose={() => setMoveLead(null)} onMove={requestMove} />
        )}

        {/* Create / Edit Lead Modal */}
        <LeadFormModal
          open={newLeadOpen || editLead !== null}
          onOpenChange={(open) => {
            if (!open) {
              setNewLeadOpen(false);
              setEditLead(null);
            }
          }}
          users={users}
          onSave={saveLead}
          saving={savingLead}
          lead={editLead}
          defaultFunnel={funnel}
          funnelStages={funnelStages}
          onDelete={deleteLead}
        />

        {/* Lost Reason Dialog */}
        <LostReasonDialog
          lead={pendingLost?.lead ?? null}
          onCancel={() => setPendingLost(null)}
          onConfirm={(reason) => {
            if (pendingLost) {
              updateLeadStatus(pendingLost.lead.id, pendingLost.stage, pendingLost.destination, { lost_reason: reason || null });
            }
            setPendingLost(null);
          }}
        />
      </div>
    </AppLayout>
  );
}

function MoveLeadDialog({ lead, funnelStages, onClose, onMove }: {
  lead: Lead;
  funnelStages: FunnelStages;
  onClose: () => void;
  onMove: (lead: Lead, stage: LeadStage, funnel: LeadFunnel) => void;
}) {
  const [funnel, setFunnel] = useState(lead.funnel);
  const [stageId, setStageId] = useState('');
  const choices = funnelStages[funnel].filter((stage) => stage.id !== lead.lead_stage_id);
  const destination = choices.find((stage) => String(stage.id) === stageId);

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move lead</DialogTitle>
          <DialogDescription>Choose where to move {lead.first_name} {lead.last_name}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="move-funnel">Funnel</Label>
          <Select value={funnel} onValueChange={(value: LeadFunnel) => { setFunnel(value); setStageId(''); }}>
            <SelectTrigger id="move-funnel"><SelectValue /></SelectTrigger>
            <SelectContent>
              {LEAD_FUNNELS.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="move-column">Column</Label>
          <Select value={stageId} onValueChange={setStageId} disabled={!choices.length}>
            <SelectTrigger id="move-column"><SelectValue placeholder={choices.length ? 'Choose a column' : 'No other columns in this funnel'} /></SelectTrigger>
            <SelectContent>
              {choices.map((stage) => <SelectItem key={stage.id} value={String(stage.id)}>{stage.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!destination} onClick={() => { if (destination) onMove(lead, destination, funnel); }}>Move lead</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function LostReasonDialog({
  lead,
  onCancel,
  onConfirm,
}: {
  lead: Lead | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');

  // Fresh textarea every time the dialog opens for a new lead.
  useEffect(() => setReason(''), [lead]);

  return (
    <Dialog open={lead !== null} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mark lead as Lost</DialogTitle>
          <DialogDescription>
            {lead
              ? `Why was ${lead.first_name} ${lead.last_name}'s project lost? This helps spot patterns later.`
              : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label htmlFor="lost_reason">Reason (optional)</Label>
          <Textarea
            id="lost_reason"
            placeholder="e.g. Went with competitor — price too high"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => onConfirm(reason.trim())}>
            Mark as Lost
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function KanbanColumn({
  stage,
  leads,
  users,
  isDropTarget,
  leadDragging,
  onLeadClick,
  onMoveLead,
  onAssignLead,
  onTurnChange,
  filtersActive,
  onColumnAction,
  canArchive,
  reordering,
}: {
  stage: LeadStage;
  leads: Lead[];
  users: CrmUser[];
  isDropTarget: boolean;
  /** A lead (not a column) is being dragged, so an empty column invites the drop. */
  leadDragging: boolean;
  onLeadClick: (lead: Lead) => void;
  onMoveLead: (lead: Lead) => void;
  onAssignLead: (lead: Lead, userId: number | null) => void;
  onTurnChange: (lead: Lead, turn: LeadTurn) => void;
  filtersActive: boolean;
  onColumnAction: (mode: 'rename' | 'color' | 'archive') => void;
  canArchive: boolean;
  reordering: boolean;
}) {
  // The whole column is a drop zone, for leads (including on empty columns) and for other columns.
  // It drags only by its grip and, like a lead card, stays in place faded while ColumnPreview follows the pointer.
  const id = columnId(stage.id);
  const { setNodeRef: setDropRef } = useDroppable({ id });
  const { setNodeRef: setDragRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({ id, disabled: reordering });
  const setRefs = (node: HTMLElement | null) => {
    setDropRef(node);
    setDragRef(node);
  };
  const surface = columnSurface(stage);
  const accentColor = columnAccent(stage);
  const renderLead = (lead: Lead, withTurn: boolean) => (
    <LeadCard
      key={lead.id}
      lead={lead}
      users={users}
      onClick={() => onLeadClick(lead)}
      onMove={() => onMoveLead(lead)}
      onAssign={(userId) => onAssignLead(lead, userId)}
      onTurnChange={withTurn ? (turn) => onTurnChange(lead, turn) : undefined}
    />
  );

  return (
    <div
      ref={setRefs}
      style={surface.style}
      className={cn(
        'flex shrink-0 flex-col rounded-lg border p-3 transition-all md:h-full md:min-h-0 md:overflow-hidden',
        stage.tracks_turns ? 'md:w-64' : 'md:w-56',
        surface.className,
        isDragging && 'opacity-50',
        isDropTarget && 'ring-primary/60 ring-2',
      )}
    >
      {/* Column Header */}
      <div className="mb-3 flex shrink-0 items-center gap-2">
        <Button variant="ghost" size="icon" ref={setActivatorNodeRef} className="size-6 shrink-0 touch-none cursor-grab"
          {...attributes} {...listeners} aria-label={'Drag to reorder ' + stage.label} tabIndex={-1}>
          <GripVertical className="size-4" />
        </Button>
        <h3 className="text-foreground flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold">
          {accentColor && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: accentColor }} />}
          <span className="min-w-0 break-words">{stage.label}</span>
        </h3>
        <span className="bg-background text-muted-foreground flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium">
          {leads.length}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={'Settings for ' + stage.label}>
              <Settings2 className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => onColumnAction('rename')}>Rename</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onColumnAction('color')}>Change color</DropdownMenuItem>
            <DropdownMenuItem disabled={!canArchive} onSelect={() => onColumnAction('archive')}>Archive</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem
              checked={stage.tracks_turns}
              onCheckedChange={(checked) =>
                router.patch(route('admin.lead-stages.update', stage.id), { tracks_turns: checked === true }, {
                  preserveScroll: true,
                  onError: () => toast.error('Could not change this column.'),
                })
              }
            >
              Split by turn
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Droppable Area */}
      <SortableContext
        id={id}
        items={leads.map((l) => l.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="min-h-[200px] space-y-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-y-contain">
          {leads.length === 0 && (
            <p
              className={cn(
                'rounded-md border border-dashed border-transparent p-2 text-xs transition-colors',
                isDropTarget && leadDragging
                  ? 'border-primary/40 text-primary'
                  : 'text-muted-foreground/70',
              )}
            >
              {isDropTarget && leadDragging ? 'Drop lead here' : 'No leads here'}
            </p>
          )}
          {stage.tracks_turns ? (
            leads.length > 0 && (
              <TurnSections stageId={stage.id} leads={leads} forceOpen={filtersActive} renderLead={(lead) => renderLead(lead, true)} />
            )
          ) : (
            leads.map((lead) => renderLead(lead, false))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

/** Won and Lost columns keep their fixed tint; other columns are tinted by their color. */
function columnSurface(stage: LeadStage): { style: CSSProperties; className: string } {
  if (stage.reporting_status === 'won') {
    return { style: {}, className: 'border-[#cbd6cb] bg-[#e9eee8] dark:border-[#39453c] dark:bg-[#202923]' };
  }
  if (stage.reporting_status === 'lost') {
    return { style: {}, className: 'border-[#dfcdcd] bg-[#f2e9e9] dark:border-[#4d3b3d] dark:bg-[#2b2224]' };
  }
  return {
    style: stage.color ? { backgroundColor: columnTint(stage.color) } : {},
    className: 'bg-[var(--column-base)] [--column-base:#f5f5f5] dark:[--column-base:#17191d]',
  };
}

function columnAccent(stage: LeadStage): string | null {
  return stage.color ?? (stage.reporting_status === 'won' ? '#788252' : stage.reporting_status === 'lost' ? '#a95b49' : null);
}

/** The lifted copy of a column while it is dragged, drawn like the dragged lead card. */
function ColumnPreview({ stage, leads, users }: { stage: LeadStage; leads: Lead[]; users: CrmUser[] }) {
  const surface = columnSurface(stage);
  const accentColor = columnAccent(stage);

  return (
    <div
      aria-hidden="true"
      style={surface.style}
      className={cn('flex h-full w-full cursor-grabbing flex-col overflow-hidden rounded-lg border p-3 shadow-lg', surface.className)}
    >
      <div className="mb-3 flex shrink-0 items-center gap-2">
        <span className="grid size-6 shrink-0 place-items-center">
          <GripVertical className="size-4" />
        </span>
        <span className="text-foreground flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold">
          {accentColor && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: accentColor }} />}
          <span className="min-w-0 truncate">{stage.label}</span>
        </span>
        <span className="bg-background text-muted-foreground flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium">
          {leads.length}
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-hidden">
        {leads.length === 0
          ? <p className="text-muted-foreground/70 p-2 text-xs">No leads here</p>
          : leads.map((lead) => <LeadCard key={lead.id} lead={lead} users={users} />)}
      </div>
    </div>
  );
}
