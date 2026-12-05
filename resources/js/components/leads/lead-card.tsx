import { Lead, LEAD_TURNS, type LeadTurn } from '@/types/crm';
import { PriorityBadge } from './priority-badge';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { Mail, Phone, MapPin, DollarSign, Calendar, User, ChevronDown } from 'lucide-react';
import { format, isPast, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Link } from '@inertiajs/react';
import type { PointerEvent } from 'react';

interface LeadCardProps {
  lead: Lead;
  users: { id: number; name: string }[];
  /** When provided, clicking the card calls this instead of navigating to the detail page. */
  onClick?: () => void;
  onMove?: () => void;
  /** When provided, the assignee line becomes a dropdown to reassign the lead. */
  onAssign?: (userId: number | null) => void;
  /** When provided (columns that track turns), shows a picker for Our turn / Their turn / Ghosted. */
  onTurnChange?: (turn: LeadTurn) => void;
}

// Keeps a press on a control from starting a card drag.
const stopDrag = (event: PointerEvent) => event.stopPropagation();

export function LeadCard({ lead, users, onClick, onMove, onAssign, onTurnChange }: LeadCardProps) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lead.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const assignedUser = users.find((u) => u.id === lead.assigned_to_user_id);
  const isOverdue =
    lead.next_follow_up_date && isPast(parseISO(lead.next_follow_up_date));

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      className={cn(
        'group bg-card text-card-foreground hover:border-primary/50 relative cursor-move rounded-lg border p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md dark:bg-[#22252b]',
        isOverdue
          ? 'border-[#bf7777] dark:border-[#a46767]'
          : 'border-[#b8bec7] dark:border-[#616975]',
        isDragging && 'opacity-50 shadow-lg',
      )}
    >
      {onClick ? (
        <button
          type="button"
          aria-label={`Edit ${lead.first_name} ${lead.last_name}`}
          className="absolute inset-0 z-10 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            onClick();
          }}
        />
      ) : (
        <Link
          href={`/admin/leads/${lead.id}`}
          className="absolute inset-0 z-10"
          aria-label={lead.first_name + ' ' + lead.last_name}
          onClick={(e) => e.stopPropagation()}
        />
      )}

      <div className="space-y-2">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm truncate">
              {lead.first_name} {lead.last_name}
            </h3>
            <PriorityBadge priority={lead.priority} className="mt-1" />
          </div>
        </div>

        {/* Contact Info */}
        <div className="text-muted-foreground space-y-1 text-xs">
          <div className="flex items-center gap-1.5 truncate">
            <Mail className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{lead.email}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 flex-shrink-0" />
            <span>{lead.phone}</span>
          </div>
          <div className="flex items-center gap-1.5 truncate">
            <MapPin className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{lead.build_location}</span>
          </div>
        </div>

        {/* Value */}
        {lead.estimated_value_cents && (
          <div className="flex items-center gap-1.5 text-sm font-bold text-green-700 dark:text-green-400">
            <DollarSign className="h-4 w-4" />
            ${(lead.estimated_value_cents / 100).toLocaleString()}
          </div>
        )}

        {/* Follow-up */}
        {lead.next_follow_up_date && (
          <div
            className={cn(
              'flex items-center gap-1.5 text-xs',
              isOverdue ? 'font-bold text-red-600 dark:text-red-400' : 'text-muted-foreground',
            )}
          >
            <Calendar className="h-3 w-3" />
            {isOverdue ? 'Overdue: ' : 'Follow-up: '}
            {format(parseISO(lead.next_follow_up_date), 'MMM d')}
          </div>
        )}

        {/* Assigned User */}
        {onAssign ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground relative z-20 -ml-2 h-7 max-w-full gap-1.5 px-2 text-xs font-normal"
                onPointerDown={stopDrag}
                aria-label={'Assign ' + lead.first_name + ' ' + lead.last_name}
              >
                <User className="h-3 w-3 shrink-0" />
                <span className="truncate">{assignedUser?.name ?? 'Assign'}</span>
                <ChevronDown className="h-3 w-3 shrink-0" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto" onPointerDown={stopDrag}>
              <DropdownMenuLabel>Assign to</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={lead.assigned_to_user_id === null ? 'none' : String(lead.assigned_to_user_id)}
                onValueChange={(value) => onAssign(value === 'none' ? null : Number(value))}
              >
                <DropdownMenuRadioItem value="none">Unassigned</DropdownMenuRadioItem>
                {users.map((user) => (
                  <DropdownMenuRadioItem key={user.id} value={String(user.id)}>
                    {user.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          assignedUser && (
            <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
              <User className="h-3 w-3" />
              {assignedUser.name}
            </div>
          )
        )}
        {(onMove || onTurnChange) && (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {onMove && (
              <Button type="button" variant="outline" size="sm" className="relative z-20 h-7" onPointerDown={stopDrag} onClick={onMove} aria-label={'Move to another column for ' + lead.first_name + ' ' + lead.last_name}>
                Move to
              </Button>
            )}
            {onTurnChange && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="relative z-20 h-7 gap-1"
                    onPointerDown={stopDrag}
                    aria-label={'Whose turn for ' + lead.first_name + ' ' + lead.last_name}
                  >
                    {LEAD_TURNS.find((turn) => turn.value === lead.turn)?.label ?? 'Our turn'}
                    <ChevronDown className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" onPointerDown={stopDrag}>
                  <DropdownMenuRadioGroup value={lead.turn} onValueChange={(value) => onTurnChange(value as LeadTurn)}>
                    {LEAD_TURNS.map((turn) => (
                      <DropdownMenuRadioItem key={turn.value} value={turn.value}>
                        {turn.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
