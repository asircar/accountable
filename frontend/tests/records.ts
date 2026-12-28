// Made-up records for tests, complete as the API sends them. A test passes only
// the fields it's about.

import type {
  ContactDetail,
  Dashboard,
  DealSaved,
  OrganizationDetail,
  Page,
  Pipeline,
  PipelineCard,
  TimelineEntry,
} from '../src/api/types';

/** The day these records are set on. */
export const TODAY = '2026-11-25';

const SAVED_AT = { created_at: '2026-11-01T09:00:00', updated_at: '2026-11-20T09:00:00' };

export function makeOrganization(fields: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return {
    id: 1,
    name: 'Northgate Logistics',
    website: 'https://northgate.example',
    industry: 'Logistics',
    notes: null,
    contact_count: 1,
    deal_count: 1,
    open_deal_count: 1,
    open_pipeline_cents: 4_800_000,
    open_expected_cents: 1_920_000,
    won_deal_count: 0,
    won_revenue_cents: 0,
    ...SAVED_AT,
    ...fields,
  };
}

export function makeContact(fields: Partial<ContactDetail> = {}): ContactDetail {
  return {
    id: 7,
    name: 'Dana Ortiz',
    email: 'dana@northgate.example',
    phone: '312-555-0142',
    job_title: 'Operations Director',
    organization_id: 1,
    organization_name: 'Northgate Logistics',
    status: 'qualified',
    deal_count: 1,
    activity_count: 0,
    ...SAVED_AT,
    ...fields,
  };
}

/** An open deal at Proposal. It suits every reply that has a deal in it. */
export function makeDeal(fields: Partial<DealSaved> = {}): DealSaved {
  return {
    id: 9,
    name: 'Northgate renewal',
    organization_id: 1,
    organization_name: 'Northgate Logistics',
    main_contact_id: 7,
    main_contact_name: 'Dana Ortiz',
    main_contact_organization_id: 1,
    main_contact_mismatch: false,
    stage: 'proposal',
    furthest_stage: 'proposal',
    value_cents: 4_800_000,
    probability: 40,
    expected_cents: 1_920_000,
    close_date: '2026-12-20',
    is_late: false,
    position: 1,
    activity_count: 0,
    became_customer: null,
    ...SAVED_AT,
    ...fields,
  };
}

/** A call logged on a deal, or whatever else `fields` make it. */
export function makeActivity(fields: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    id: 1,
    kind: 'call',
    description: 'Pricing call. They asked for a three-year option.',
    from_stage: null,
    to_stage: null,
    occurred_at: '2026-11-24T15:30:00',
    follow_up_date: null,
    follow_up_done: false,
    follow_up_state: null,
    contact_id: null,
    contact_name: null,
    deal_id: 9,
    deal_name: 'Northgate renewal',
    ...fields,
  };
}

export function makeCard(fields: Partial<PipelineCard> = {}): PipelineCard {
  return {
    id: 9,
    name: 'Northgate renewal',
    stage: 'proposal',
    value_cents: 4_800_000,
    probability: 40,
    close_date: '2026-12-20',
    position: 1,
    is_late: false,
    organization_id: 1,
    organization_name: 'Northgate Logistics',
    main_contact_id: 7,
    main_contact_name: 'Dana Ortiz',
    ...fields,
  };
}

export function makePipeline(items: PipelineCard[] = [makeCard()]): Pipeline {
  return { items, today: TODAY, closed_since: '2026-10-26' };
}

/** A year of sales, with one open deal and nothing to follow up. */
export function makeDashboard(fields: Partial<Dashboard> = {}): Dashboard {
  return {
    today: TODAY,
    headline: {
      revenue_this_month_cents: 6_000_000,
      revenue_last_month_cents: 5_000_000,
      deals_won_this_month: 3,
      deals_won_last_month: 2,
      open_pipeline_cents: 4_800_000,
      open_deal_count: 1,
      expected_cents: 1_920_000,
    },
    months: [
      { month: '2025-12-01', revenue_cents: 1_000_000, deals_won: 1 },
      { month: '2026-01-01', revenue_cents: 2_000_000, deals_won: 1 },
      { month: '2026-02-01', revenue_cents: 0, deals_won: 0 },
      { month: '2026-03-01', revenue_cents: 3_000_000, deals_won: 2 },
      { month: '2026-04-01', revenue_cents: 2_500_000, deals_won: 1 },
      { month: '2026-05-01', revenue_cents: 4_000_000, deals_won: 2 },
      { month: '2026-06-01', revenue_cents: 3_500_000, deals_won: 2 },
      { month: '2026-07-01', revenue_cents: 9_000_000, deals_won: 4 },
      { month: '2026-08-01', revenue_cents: 4_500_000, deals_won: 2 },
      { month: '2026-09-01', revenue_cents: 5_500_000, deals_won: 3 },
      { month: '2026-10-01', revenue_cents: 5_000_000, deals_won: 2 },
      { month: '2026-11-01', revenue_cents: 6_000_000, deals_won: 3 },
    ],
    pipeline: [
      { stage: 'new', count: 0, value_cents: 0, expected_cents: 0 },
      { stage: 'qualified', count: 0, value_cents: 0, expected_cents: 0 },
      { stage: 'proposal', count: 1, value_cents: 4_800_000, expected_cents: 1_920_000 },
      { stage: 'negotiation', count: 0, value_cents: 0, expected_cents: 0 },
    ],
    funnel: [
      { stage: 'new', count: 40, value_cents: 80_000_000, share_from_previous: null },
      { stage: 'qualified', count: 30, value_cents: 64_000_000, share_from_previous: 0.75 },
      { stage: 'proposal', count: 24, value_cents: 52_000_000, share_from_previous: 0.8 },
      { stage: 'negotiation', count: 23, value_cents: 46_000_000, share_from_previous: 0.96 },
      { stage: 'won', count: 23, value_cents: 46_000_000, share_from_previous: 1 },
    ],
    follow_ups: [],
    recent: [],
    ...fields,
  };
}

/** One page of a table, holding these rows. */
export function makePage<T>(items: T[], fields: Partial<Page<T>> = {}): Page<T> {
  return { items, total: items.length, page: 1, page_size: 25, ...fields };
}
