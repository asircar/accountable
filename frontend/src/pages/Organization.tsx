import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useOrganization, useOrganizationContacts, useOrganizationDeals } from '../api/organizations';
import { contactColumns, dealColumns } from '../components/columns';
import { Figure } from '../components/Figure';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { RecordStates } from '../components/RecordStates';
import { TablePanel } from '../components/TablePanel';
import { formatCount, formatMoney, plural } from '../lib/format';
import { useTableParams } from '../lib/useTableParams';

const CONTACTS = { sort: 'name' };
const DEALS = { sort: 'stage' };

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const org = useOrganization(id);
  const contactsTable = useTableParams(CONTACTS, 'c_');
  const dealsTable = useTableParams(DEALS, 'd_');
  const contacts = useOrganizationContacts(id, contactsTable.params);
  const deals = useOrganizationDeals(id, dealsTable.params);
  const editors = useRecordEditors({
    leaveTo: (target) => (target.kind === 'organization' && target.id === id ? '/organizations' : null),
  });
  const contactCols = useMemo(
    () =>
      contactColumns({
        showOrganization: false,
        onEdit: editors.editContact,
        onDelete: (c) => editors.confirmDelete({ kind: 'contact', id: c.id, name: c.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const dealCols = useMemo(
    () =>
      dealColumns({
        showOrganization: false,
        onEdit: editors.editDeal,
        onDelete: (d) => editors.confirmDelete({ kind: 'deal', id: d.id, name: d.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!org.data) return <RecordStates error={org.error} isLoading={org.isLoading} noun="organization" listPath="/organizations" />;
  const o = org.data;
  const picked = { id: o.id, name: o.name };

  return (
    <>
      <PageHead
        title={o.name}
        sub={
          <>
            {o.industry ?? 'No industry'}
            {o.website ? (
              <>
                {' · '}
                <a href={o.website} target="_blank" rel="noreferrer">
                  {o.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                </a>
              </>
            ) : null}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => editors.editOrganization(o)}>
              <Icon name="edit" size={16} />
              Edit
            </button>
            <button type="button" className="btn" onClick={() => editors.confirmDelete({ kind: 'organization', id: o.id, name: o.name })}>
              <Icon name="trash" size={16} />
              Delete
            </button>
          </>
        }
      />
      <div className="figures-row">
        <Figure label="Open pipeline" sub={plural(o.open_deal_count, 'open deal')}>
          {formatMoney(o.open_pipeline_cents)}
        </Figure>
        <Figure label="Expected revenue" sub="Value times probability, open deals">
          {formatMoney(o.open_expected_cents)}
        </Figure>
        <Figure label="Won revenue" sub={plural(o.won_deal_count, 'deal')}>
          {formatMoney(o.won_revenue_cents)}
        </Figure>
        <Figure label="Contacts" sub={<a href="#contacts">See them below</a>}>
          {formatCount(o.contact_count)}
        </Figure>
      </div>
      <section className="panel" aria-labelledby="org-details" style={{ marginBottom: 18 }}>
        <div className="panel-head">
          <h2 id="org-details">Details</h2>
        </div>
        <dl className="details">
          <dt>Industry</dt>
          <dd>{o.industry ?? <span className="muted">Not set</span>}</dd>
          <dt>Website</dt>
          <dd>
            {o.website ? (
              <a href={o.website} target="_blank" rel="noreferrer">
                {o.website}
              </a>
            ) : (
              <span className="muted">Not set</span>
            )}
          </dd>
          <dt>Notes</dt>
          <dd className="notes">{o.notes ?? <span className="muted">No notes</span>}</dd>
        </dl>
      </section>
      <div className="stack" id="contacts">
        <TablePanel
          title={`Contacts at ${o.name}`}
          noun="contacts"
          params={contactsTable.params}
          data={contacts.data}
          isLoading={contacts.isLoading}
          isError={contacts.isError}
          columns={contactCols}
          onSearch={contactsTable.setSearch}
          onSort={contactsTable.sortBy}
          onPage={contactsTable.setPage}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          emptyText={`No contacts at ${o.name} yet.`}
          heading={
            <div className="panel-head">
              <h2>Contacts</h2>
              <button type="button" className="btn quiet small" onClick={() => editors.addContact(picked)}>
                <Icon name="plus" size={14} />
                Add contact
              </button>
            </div>
          }
        />
        <TablePanel
          title={`Deals with ${o.name}`}
          noun="deals"
          params={dealsTable.params}
          data={deals.data}
          isLoading={deals.isLoading}
          isError={deals.isError}
          columns={dealCols}
          onSearch={dealsTable.setSearch}
          onSort={dealsTable.sortBy}
          onPage={dealsTable.setPage}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          emptyText={`No deals with ${o.name} yet.`}
          heading={
            <div className="panel-head">
              <h2>Deals</h2>
              <button type="button" className="btn quiet small" onClick={() => editors.addDeal({ organization: picked })}>
                <Icon name="plus" size={14} />
                Add deal
              </button>
            </div>
          }
        />
      </div>
      {editors.dialogs}
    </>
  );
}
