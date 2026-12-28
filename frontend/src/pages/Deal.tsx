import { Link, useParams } from 'react-router';
import { useDeal } from '../api/deals';
import { NoOrganization } from '../components/columns';
import { DateText } from '../components/DateText';
import { mainContactMoved } from '../components/DealForm';
import { Figure } from '../components/Figure';
import { Icon } from '../components/Icon';
import { LatePill } from '../components/LatePill';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { RecordStates } from '../components/RecordStates';
import { StageBadge } from '../components/StageBadge';
import { Timeline } from '../components/Timeline';
import { formatMoney, formatPercent } from '../lib/format';
import { isOpen, stageOf } from '../lib/stages';

export function DealPage() {
  const id = Number(useParams().id);
  const deal = useDeal(id);
  const editors = useRecordEditors({
    leaveTo: (target) => (target.kind === 'deal' && target.id === id ? '/deals' : null),
  });

  if (!deal.data) return <RecordStates error={deal.error} isLoading={deal.isLoading} noun="deal" listPath="/deals" />;
  const d = deal.data;
  const open = isOpen(d.stage);
  const organization = d.organization_id ? (
    <Link to={`/organizations/${d.organization_id}`}>{d.organization_name}</Link>
  ) : (
    <NoOrganization />
  );
  const contact = d.main_contact_id ? (
    <Link to={`/contacts/${d.main_contact_id}`}>{d.main_contact_name}</Link>
  ) : (
    <span className="muted">No main contact</span>
  );

  return (
    <>
      <PageHead
        title={d.name}
        badge={<StageBadge stage={d.stage} />}
        sub={
          <>
            {organization}
            {' · '}
            {contact}
          </>
        }
        actions={
          <>
            <button type="button" className="btn" onClick={() => editors.editDeal(d)}>
              <Icon name="edit" size={16} />
              Edit
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => editors.confirmDelete({ kind: 'deal', id: d.id, name: d.name })}
            >
              <Icon name="trash" size={16} />
              Delete
            </button>
          </>
        }
      />
      {d.organization_id === null ? (
        <p className="warning grid" role="note">
          <Icon name="alert" size={18} />
          This deal's organization was deleted, so it shows No organization. Edit the deal to choose one; saving asks
          for it.
        </p>
      ) : null}
      {mainContactMoved(d) ? (
        <p className="warning grid" role="note">
          <Icon name="alert" size={18} />
          Main contact no longer works at this organization. Edit the deal to choose one who does, or none.
        </p>
      ) : null}
      <div className="figures-row">
        <Figure label="Value">{formatMoney(d.value_cents)}</Figure>
        <Figure
          label="Probability of close"
          sub={
            open ? `Usual for ${stageOf(d.stage).name}: ${stageOf(d.stage).probability}%` : `Always, when ${d.stage}`
          }
        >
          {formatPercent(d.probability)}
        </Figure>
        <Figure label="Expected revenue" sub={open ? 'Value times probability' : 'Closed deals expect nothing more'}>
          {formatMoney(d.expected_cents)}
        </Figure>
        <Figure
          label={open ? 'Expected close date' : 'Close date'}
          tone={d.is_late ? 'late' : undefined}
          sub={d.is_late ? <LatePill /> : undefined}
        >
          <DateText value={d.close_date} />
        </Figure>
      </div>
      <div className="record-layout">
        <section className="panel" aria-labelledby="deal-details">
          <div className="panel-head">
            <h2 id="deal-details">Details</h2>
          </div>
          <dl className="details">
            <dt>Stage</dt>
            <dd>
              <StageBadge stage={d.stage} />
            </dd>
            <dt>Organization</dt>
            <dd>{organization}</dd>
            <dt>Main contact</dt>
            <dd>{contact}</dd>
            <dt>Furthest stage</dt>
            <dd>
              <StageBadge stage={d.furthest_stage} />
            </dd>
          </dl>
        </section>
        <Timeline owner={{ kind: 'deal', id: d.id }} />
      </div>
      {editors.dialogs}
    </>
  );
}
