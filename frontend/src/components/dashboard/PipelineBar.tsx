// The open pipeline as one bar split by stage, with each stage's value, share,
// count and expected revenue under it (DASH-4).

import { Link } from 'react-router';
import type { Dashboard } from '../../api/types';
import { stageShares } from '../../lib/dashboard';
import { formatMoney, formatPercent, plural } from '../../lib/format';

export function PipelineBar({ data }: { data: Dashboard }) {
  const shares = stageShares(data.pipeline);
  const summary = shares.map((s) => `${s.name} ${formatMoney(s.valueCents)}`).join(', ');
  return (
    <section className="panel grid" aria-labelledby="pipeline-bar-title">
      <div className="panel-head">
        <div>
          <h2 id="pipeline-bar-title">Open pipeline</h2>
          <p className="sub">Share of the open pipeline's value at each stage</p>
        </div>
        <Link to="/pipeline" className="panel-link">
          Open the board
        </Link>
      </div>
      <div className="split" role="img" aria-label={`Open pipeline by stage: ${summary}`}>
        {shares.map((s) =>
          s.valueCents > 0 ? (
            <div
              key={s.stage}
              style={{ flex: s.valueCents, background: s.color }}
              title={`${s.name}: ${formatMoney(s.valueCents)}`}
            />
          ) : null,
        )}
      </div>
      <ul className="split-legend">
        {shares.map((s) => (
          <li key={s.stage} data-testid={`stage-${s.stage}`}>
            <div className="name">
              <i className="dot" style={{ background: s.color }} aria-hidden="true" />
              {s.name}
              <small>
                {plural(s.count, 'deal')} · {formatPercent(s.share)}
              </small>
            </div>
            <div className="value">{formatMoney(s.valueCents)}</div>
            <div className="sub">
              {formatMoney(s.expectedCents)} expected at {s.probability}%
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
