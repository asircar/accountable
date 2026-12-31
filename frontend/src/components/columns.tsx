// The columns of the Organizations, Contacts and Deals tables (ORGS-1, CONS-1,
// DEALS-1), also used by the smaller tables on record pages.

import { createColumnHelper } from '@tanstack/react-table';
import { Link } from 'react-router';
import type { Contact, Deal, Organization } from '../api/types';
import { formatCount, formatPercent } from '../lib/format';
import { RowActions, tableSetup, type Column } from './DataTable';
import { DateText } from './DateText';
import { LatePill } from './LatePill';
import { Money } from './Money';
import { StageBadge } from './StageBadge';
import { StatusBadge } from './StatusBadge';

interface Actions<T> {
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
}

const orgHelper = createColumnHelper<typeof tableSetup, Organization>();
const contactHelper = createColumnHelper<typeof tableSetup, Contact>();
const dealHelper = createColumnHelper<typeof tableSetup, Deal>();

export function NoOrganization() {
  return <span className="muted">No organization</span>;
}

export function organizationColumns({ onEdit, onDelete }: Actions<Organization>): Column<Organization>[] {
  return orgHelper.columns([
    orgHelper.accessor('name', {
      header: 'Name',
      meta: { sortKey: 'name' },
      cell: (info) => (
        <Link className="row-name" to={`/organizations/${info.row.original.id}`}>
          {info.getValue()}
        </Link>
      ),
    }),
    orgHelper.accessor('industry', {
      header: 'Industry',
      meta: { sortKey: 'industry' },
      cell: (info) => info.getValue() ?? '',
    }),
    orgHelper.accessor('website', {
      header: 'Website',
      meta: { sortKey: 'website' },
      cell: (info) => {
        const site = info.getValue();
        return site ? (
          <a href={site} target="_blank" rel="noreferrer">
            {site.replace(/^https?:\/\//, '').replace(/\/$/, '')}
          </a>
        ) : (
          ''
        );
      },
    }),
    orgHelper.accessor('contact_count', {
      header: 'Contacts',
      meta: { sortKey: 'contacts', numeric: true },
      cell: (info) => <span className="mono">{formatCount(info.getValue())}</span>,
    }),
    orgHelper.accessor('open_deal_count', {
      header: 'Open deals',
      meta: { sortKey: 'open_deals', numeric: true },
      cell: (info) => <span className="mono">{formatCount(info.getValue())}</span>,
    }),
    orgHelper.accessor('open_pipeline_cents', {
      header: 'Open pipeline',
      meta: { sortKey: 'open_pipeline', numeric: true },
      cell: (info) => <Money cents={info.getValue()} />,
    }),
    orgHelper.display({
      id: 'actions',
      header: () => <span className="visually-hidden">Actions</span>,
      cell: (info) => (
        <RowActions
          name={info.row.original.name}
          onEdit={() => onEdit(info.row.original)}
          onDelete={() => onDelete(info.row.original)}
        />
      ),
    }),
  ]);
}

export function contactColumns({
  onEdit,
  onDelete,
  showOrganization = true,
}: Actions<Contact> & { showOrganization?: boolean }): Column<Contact>[] {
  return contactHelper.columns([
    contactHelper.accessor('name', {
      header: 'Name',
      meta: { sortKey: 'name' },
      cell: (info) => (
        <Link className="row-name" to={`/contacts/${info.row.original.id}`}>
          {info.getValue()}
        </Link>
      ),
    }),
    contactHelper.accessor('status', {
      header: 'Status',
      meta: { sortKey: 'status' },
      cell: (info) => <StatusBadge status={info.getValue()} />,
    }),
    ...(showOrganization
      ? [
          contactHelper.accessor('organization_name', {
            header: 'Organization',
            meta: { sortKey: 'organization' },
            cell: (info) =>
              info.row.original.organization_id ? (
                <Link to={`/organizations/${info.row.original.organization_id}`}>{info.getValue()}</Link>
              ) : (
                <NoOrganization />
              ),
          }),
        ]
      : []),
    contactHelper.accessor('job_title', {
      header: 'Job title',
      meta: { sortKey: 'job_title' },
      cell: (info) => info.getValue() ?? '',
    }),
    contactHelper.accessor('email', {
      header: 'Email',
      meta: { sortKey: 'email' },
      cell: (info) => {
        const email = info.getValue();
        return email ? <a href={`mailto:${email}`}>{email}</a> : '';
      },
    }),
    contactHelper.accessor('phone', {
      header: 'Phone',
      meta: { sortKey: 'phone' },
      cell: (info) => <span className="mono">{info.getValue() ?? ''}</span>,
    }),
    contactHelper.display({
      id: 'actions',
      header: () => <span className="visually-hidden">Actions</span>,
      cell: (info) => (
        <RowActions
          name={info.row.original.name}
          onEdit={() => onEdit(info.row.original)}
          onDelete={() => onDelete(info.row.original)}
        />
      ),
    }),
  ]);
}

export function dealColumns({
  onEdit,
  onDelete,
  showOrganization = true,
  showContact = true,
  compact = false,
}: Actions<Deal> & { showOrganization?: boolean; showContact?: boolean; compact?: boolean }): Column<Deal>[] {
  return dealHelper.columns([
    dealHelper.accessor('name', {
      header: 'Name',
      meta: { sortKey: 'name' },
      cell: (info) => (
        <Link className="row-name" to={`/deals/${info.row.original.id}`}>
          {info.getValue()}
        </Link>
      ),
    }),
    ...(showOrganization && !compact
      ? [
          dealHelper.accessor('organization_name', {
            header: 'Organization',
            meta: { sortKey: 'organization' },
            cell: (info) =>
              info.row.original.organization_id ? (
                <Link to={`/organizations/${info.row.original.organization_id}`}>{info.getValue()}</Link>
              ) : (
                <NoOrganization />
              ),
          }),
        ]
      : []),
    ...(showContact
      ? [
          dealHelper.accessor('main_contact_name', {
            header: 'Main contact',
            meta: { sortKey: 'main_contact' },
            cell: (info) =>
              info.row.original.main_contact_id ? (
                <Link to={`/contacts/${info.row.original.main_contact_id}`}>{info.getValue()}</Link>
              ) : (
                <span className="muted">None</span>
              ),
          }),
        ]
      : []),
    dealHelper.accessor('stage', {
      header: 'Stage',
      meta: { sortKey: 'stage' },
      cell: (info) => <StageBadge stage={info.getValue()} />,
    }),
    dealHelper.accessor('value_cents', {
      header: 'Value',
      meta: { sortKey: 'value', numeric: true },
      cell: (info) => <Money cents={info.getValue()} />,
    }),
    ...(compact
      ? []
      : [
          dealHelper.accessor('probability', {
            header: 'Probability',
            meta: { sortKey: 'probability', numeric: true },
            cell: (info) => <span className="mono">{formatPercent(info.getValue())}</span>,
          }),
        ]),
    dealHelper.accessor('close_date', {
      header: 'Close date',
      meta: { sortKey: 'close_date' },
      cell: (info) => (
        <span className="close-cell">
          <DateText value={info.getValue()} className={info.row.original.is_late ? 'overdue-text' : undefined} />
          {info.row.original.is_late ? <LatePill /> : null}
        </span>
      ),
    }),
    dealHelper.display({
      id: 'actions',
      header: () => <span className="visually-hidden">Actions</span>,
      cell: (info) => (
        <RowActions
          name={info.row.original.name}
          onEdit={() => onEdit(info.row.original)}
          onDelete={() => onDelete(info.row.original)}
        />
      ),
    }),
  ]);
}
