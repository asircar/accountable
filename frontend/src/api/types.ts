// The shapes the API sends, matching backend/app/schemas.py. Money is in cents.

import type { Stage, Status } from '../lib/stages';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_pipeline_cents: number;
  created_at: string;
  updated_at: string;
}

export interface OrganizationDetail extends Organization {
  deal_count: number;
  open_expected_cents: number;
  won_revenue_cents: number;
  won_deal_count: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  created_at: string;
  updated_at: string;
}

export interface ContactDetail extends Contact {
  deal_count: number;
  activity_count: number;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
  main_contact_organization_id: number | null;
  stage: Stage;
  furthest_stage: Stage;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string;
  is_late: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface DealDetail extends Deal {
  main_contact_mismatch: boolean;
  activity_count: number;
}

export interface Person {
  id: number;
  name: string;
}

export interface DealSaved extends DealDetail {
  became_customer: Person | null;
}

export type ActivityKind = 'note' | 'call' | 'email' | 'stage_change';
export type FollowUpState = 'overdue' | 'today' | 'soon' | 'later';

export interface TimelineEntry {
  id: number;
  kind: ActivityKind;
  description: string;
  from_stage: Stage | null;
  to_stage: Stage | null;
  occurred_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  follow_up_state: FollowUpState | null;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
}

export interface Timeline {
  items: TimelineEntry[];
  next_before: string | null;
}

export interface PipelineCard {
  id: number;
  name: string;
  stage: Stage;
  value_cents: number;
  probability: number;
  close_date: string;
  position: number;
  is_late: boolean;
  organization_id: number | null;
  organization_name: string | null;
  main_contact_id: number | null;
  main_contact_name: string | null;
}

export interface Pipeline {
  items: PipelineCard[];
  today: string;
  closed_since: string;
}

export interface Dashboard {
  today: string;
  headline: {
    revenue_this_month_cents: number;
    revenue_last_month_cents: number;
    deals_won_this_month: number;
    deals_won_last_month: number;
    open_pipeline_cents: number;
    open_deal_count: number;
    expected_cents: number;
  };
  months: { month: string; revenue_cents: number; deals_won: number }[];
  pipeline: { stage: Stage; count: number; value_cents: number; expected_cents: number }[];
  funnel: { stage: Stage; count: number; value_cents: number; share_from_previous: number | null }[];
  follow_ups: TimelineEntry[];
  recent: TimelineEntry[];
}
