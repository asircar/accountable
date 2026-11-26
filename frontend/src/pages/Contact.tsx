import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useContact, useContactDeals } from '../api/contacts';
import { dealColumns, NoOrganization } from '../components/columns';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { RecordStates } from '../components/RecordStates';
import { StatusBadge } from '../components/StatusBadge';
import { TablePanel } from '../components/TablePanel';
import { Timeline } from '../components/Timeline';
import { useTableParams } from '../lib/useTableParams';

const DEALS = { sort: 'stage' };

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const contact = useContact(id);
  const dealsTable = useTableParams(DEALS, 'd_');
  const deals = useContactDeals(id, dealsTable.params);
  const editors = useRecordEditors({
    leaveTo: (target) => (target.kind === 'contact' && target.id === id ? '/contacts' : null),
  });
  const dealCols = useMemo(
    () =>
      dealColumns({
        showContact: false,
        compact: true,
        onEdit: editors.editDeal,
        onDelete: (d) => editors.confirmDelete({ kind: 'deal', id: d.id, name: d.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!contact.data) return <RecordStates error={contact.error} isLoading={contact.isLoading} noun="contact" listPath="/contacts" />;
  const c = contact.data;
  const organization = c.organization_id ? <Link to={`/organizations/${c.organization_id}`}>{c.organization_name}</Link> : <NoOrganization />;

  return (
    <>
      <PageHead
        title={c.name}
        badge={<StatusBadge status={c.status} />}
        sub={
          <>
            {c.job_title ? `${c.job_title} · ` : ''}
            {organization}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => editors.editContact(c)}>
              <Icon name="edit" size={16} />
              Edit
            </button>
            <button type="button" className="btn" onClick={() => editors.confirmDelete({ kind: 'contact', id: c.id, name: c.name })}>
              <Icon name="trash" size={16} />
              Delete
            </button>
          </>
        }
      />
      <div className="record-top">
        <section className="panel" aria-labelledby="contact-details">
            <div className="panel-head">
              <h2 id="contact-details">Details</h2>
            </div>
            <dl className="details">
              <dt>Email</dt>
              <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <span className="muted">Not set</span>}</dd>
              <dt>Phone</dt>
              <dd>{c.phone ? <span className="mono">{c.phone}</span> : <span className="muted">Not set</span>}</dd>
              <dt>Job title</dt>
              <dd>{c.job_title ?? <span className="muted">Not set</span>}</dd>
              <dt>Organization</dt>
              <dd>{organization}</dd>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={c.status} />
              </dd>
            </dl>
        </section>
        <TablePanel
            title={`Deals with ${c.name} as main contact`}
            noun="deals"
            params={dealsTable.params}
            data={deals.data}
            isLoading={deals.isLoading}
            isError={deals.isError}
            columns={dealCols}
            compact
            onSearch={dealsTable.setSearch}
            onSort={dealsTable.sortBy}
            onPage={dealsTable.setPage}
            onOpen={(d) => navigate(`/deals/${d.id}`)}
            emptyText={`${c.name} isn't the main contact for any deals.`}
            heading={
              <div className="panel-head">
                <div>
                  <h2>Deals</h2>
                  <p className="sub">Where they're the main contact</p>
                </div>
              </div>
            }
          />
      </div>
      <Timeline owner={{ kind: 'contact', id: c.id }} />
      {editors.dialogs}
    </>
  );
}
