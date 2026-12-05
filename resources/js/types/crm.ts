// Shared types for the CRM Pipeline feature. These mirror the Lead and
// LeadActivity models as serialized by LeadController.

export type LeadFunnel = 'general' | 'cornerstone';

export const LEAD_FUNNELS: { value: LeadFunnel; label: string }[] = [
  { value: 'general', label: 'Sales pipeline' },
  { value: 'cornerstone', label: 'Cornerstone / spec homes' },
];

export interface LeadStage {
  id: number;
  label: string;
  color: string | null;
  reporting_status: Lead['status'];
  legacy_key: Lead['status'] | null;
  is_intake: boolean;
  /** Splits the column into Our turn (grouped by time since contact), Their turn, and Ghosted. */
  tracks_turns: boolean;
}

export type LeadTurn = 'ours' | 'theirs' | 'ghosted';

export const LEAD_TURNS: { value: LeadTurn; label: string }[] = [
  { value: 'ours', label: 'Our turn' },
  { value: 'theirs', label: 'Their turn' },
  { value: 'ghosted', label: 'Ghosted' },
];

export type FunnelStages = Record<LeadFunnel, LeadStage[]>;

export interface Lead {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  build_location: string | null;
  project_details: string | null;
  status:
    | 'new'
    | 'contacted'
    | 'qualified'
    | 'meeting_scheduled'
    | 'proposal_sent'
    | 'won'
    | 'lost';
  lead_stage_id: number | null;
  stage?: LeadStage | null;
  priority: 'low' | 'medium' | 'high';
  source: string;
  funnel: LeadFunnel;
  estimated_value_cents: number | null;
  next_follow_up_date: string | null;
  assigned_to_user_id: number | null;
  turn: LeadTurn;
  last_contacted_at: string | null;
  submitted_at: string | null;
  lost_reason: string | null;
  won_at: string | null;
  lost_at: string | null;
  converted_project_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface NewLead {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  build_location?: string | null;
  project_details?: string | null;
  status?: Lead['status'];
  lead_stage_id?: number;
  priority?: Lead['priority'];
  source?: string;
  funnel?: LeadFunnel;
  estimated_value_cents?: number | null;
  next_follow_up_date?: string | null;
  assigned_to_user_id?: number | null;
}

export interface LeadActivity {
  id: number;
  lead_id: number;
  activity_type: 'call' | 'email' | 'meeting' | 'note' | 'sms';
  title: string;
  description: string | null;
  scheduled_at: string | null;
  completed_at: string | null;
  created_by: {
    id: number;
    name: string;
  };
  created_at: string;
}

export interface CrmUser {
  id: number;
  name: string;
}

export function correspondingStage(lead: Lead, from: LeadStage[], to: LeadStage[]): LeadStage | undefined {
  const current = from.find((stage) => stage.id === lead.lead_stage_id);
  if (current?.is_intake) return to.find((stage) => stage.is_intake);
  if (current?.legacy_key) return to.find((stage) => stage.legacy_key === current.legacy_key);
  if (!current) return undefined;
  const matches = to.filter((stage) => stage.label === current.label && stage.reporting_status === current.reporting_status);
  return matches.length === 1 ? matches[0] : undefined;
}
