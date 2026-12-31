// The 10 newest timeline entries of any kind, grouped by day, each linking to its
// contact or deal (DASH-7).

import { Link } from 'react-router';
import type { Dashboard, TimelineEntry } from '../../api/types';
import { byDay } from '../../lib/dashboard';
import { formatDate, formatTime } from '../../lib/format';
import { Icon } from '../Icon';
import { StageBadge } from '../StageBadge';
import { kindName } from '../Timeline';

function Title({ entry }: { entry: TimelineEntry }) {
  const link = entry.deal_id ? (
    <Link to={`/deals/${entry.deal_id}`}>{entry.deal_name}</Link>
  ) : (
    <Link to={`/contacts/${entry.contact_id}`}>{entry.contact_name}</Link>
  );
  if (entry.kind === 'stage_change') return <b>{link}</b>;
  return (
    <>
      <b>{kindName(entry.kind)}</b> {entry.deal_id ? 'on' : 'with'} {link}
    </>
  );
}

export function RecentActivity({ data }: { data: Dashboard }) {
  const days = byDay(data.recent);
  return (
    <section className="panel" aria-labelledby="recent-title">
      <div className="panel-head">
        <div>
          <h2 id="recent-title">Recent activity</h2>
          <p className="sub">Calls, emails, notes and stage changes</p>
        </div>
      </div>
      {days.length === 0 ? <p className="loading-line">Nothing has happened yet.</p> : null}
      {days.map((day) => (
        <div key={day.day}>
          <h3 className="day">{formatDate(day.day)}</h3>
          <ul className="act-list">
            {day.items.map((entry) => (
              <li className="act" key={entry.id} data-testid="recent-entry">
                <time className="act-time" dateTime={entry.occurred_at}>
                  {formatTime(entry.occurred_at)}
                </time>
                <span className="act-icon" aria-hidden="true">
                  <Icon
                    name={entry.kind === 'stage_change' ? 'stage' : (entry.kind as 'note' | 'call' | 'email')}
                    size={15}
                  />
                </span>
                <div>
                  <div className="act-title">
                    <Title entry={entry} />
                  </div>
                  <div className="act-text">
                    {entry.kind === 'stage_change' && entry.from_stage && entry.to_stage ? (
                      <>
                        <StageBadge stage={entry.from_stage} chip /> to <StageBadge stage={entry.to_stage} chip />
                      </>
                    ) : (
                      entry.description
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
