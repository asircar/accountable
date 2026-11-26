// Every open follow-up that is overdue or due in the next 7 days, overdue first,
// each of which can be marked done right here (DASH-6).

import { Link } from 'react-router';
import { useUpdateActivity } from '../../api/activities';
import { errorMessage } from '../../api/client';
import type { Dashboard } from '../../api/types';
import { followUpGroups } from '../../lib/dashboard';
import { formatDate } from '../../lib/format';
import { Icon } from '../Icon';
import { useToast } from '../Toast';

export function FollowUps({ data }: { data: Dashboard }) {
  const groups = followUpGroups(data.follow_ups);
  const update = useUpdateActivity();
  const toast = useToast();
  const done = async (id: number, text: string) => {
    try {
      await update.mutateAsync({ id, values: { follow_up_done: true } });
      toast(`Marked done: ${text}`);
    } catch (error) {
      toast(errorMessage(error), 'error');
    }
  };
  return (
    <section className="panel" aria-labelledby="follow-ups-title">
      <div className="panel-head">
        <div>
          <h2 id="follow-ups-title">Follow-ups this week</h2>
          <p className="sub">Overdue or due in the next 7 days</p>
        </div>
      </div>
      {groups.length === 0 ? <p className="loading-line">No follow-ups due in the next 7 days.</p> : null}
      {groups.map((group) => (
        <div key={group.key} className="fu-group">
          <h3 className={group.key === 'overdue' ? 'group-title overdue' : 'group-title'}>
            {group.title}
            <span className="mono">{group.items.length}</span>
          </h3>
          <ul className="fu-list">
            {group.items.map((f) => (
              <li key={f.id} className={group.key === 'overdue' ? 'fu overdue' : 'fu'} data-testid="follow-up">
                <button
                  type="button"
                  className="check"
                  aria-label={`Mark done: ${f.description}`}
                  disabled={update.isPending}
                  onClick={() => done(f.id, f.description)}
                >
                  <Icon name="check" size={12} />
                </button>
                <div>
                  <div className="fu-text">{f.description}</div>
                  <div className="fu-on">
                    {f.deal_id ? (
                      <>
                        Deal: <Link to={`/deals/${f.deal_id}`}>{f.deal_name}</Link>
                      </>
                    ) : (
                      <>
                        Contact: <Link to={`/contacts/${f.contact_id}`}>{f.contact_name}</Link>
                      </>
                    )}
                  </div>
                </div>
                <div className="fu-due">
                  <span className="mono">{formatDate(f.follow_up_date!)}</span>
                  {group.key === 'overdue' ? <b>Overdue</b> : group.key === 'today' ? <b>Today</b> : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
