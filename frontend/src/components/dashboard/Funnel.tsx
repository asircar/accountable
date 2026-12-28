// The value that reached each stage, for deals created in the last 12 months, with
// the count of deals and the share that went on from the stage before (DASH-5).

import { Cell, Funnel as RechartsFunnel, FunnelChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Dashboard } from '../../api/types';
import { formatMoney, formatPercent, plural } from '../../lib/format';
import { stageOf } from '../../lib/stages';

const ROW = 52;

function FunnelTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: { name: string; valueCents: number; count: number } }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="chart-tip">
      {row.name}
      <br />
      <b>{formatMoney(row.valueCents)}</b> from {plural(row.count, 'deal')}
    </div>
  );
}

export function Funnel({ data }: { data: Dashboard }) {
  const rows = data.funnel.map((step) => ({
    name: stageOf(step.stage).name,
    stage: step.stage,
    value: Math.max(step.value_cents, 1),
    valueCents: step.value_cents,
    count: step.count,
    share: step.share_from_previous,
    fill: stageOf(step.stage).color,
  }));
  return (
    <section className="panel" aria-labelledby="funnel-title">
      <div className="panel-head">
        <div>
          <h2 id="funnel-title">Sales funnel</h2>
          <p className="sub">Value that reached each stage, deals created in the last 12 months</p>
        </div>
      </div>
      <div className="funnel-wrap">
        <ol className="funnel-labels" aria-label="Sales funnel">
          {rows.map((r) => (
            <li className="funnel-label" key={r.stage} data-testid={`funnel-${r.stage}`}>
              <div className="name">
                <i className="dot" style={{ background: r.fill }} aria-hidden="true" />
                {r.name}
              </div>
              <div className="val">
                {formatMoney(r.valueCents)}
                <small>{plural(r.count, 'deal')}</small>
                {r.share !== null ? (
                  <span className="visually-hidden">
                    , {formatPercent(r.share * 100)} went on from the stage before
                  </span>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        <div className="chart funnel-chart" aria-hidden="true">
          <ResponsiveContainer width="100%" height={rows.length * ROW}>
            <FunnelChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
              <Tooltip content={<FunnelTip />} isAnimationActive={false} />
              <RechartsFunnel
                dataKey="value"
                data={rows}
                isAnimationActive={false}
                lastShapeType="rectangle"
                stroke="#fff"
                strokeWidth={3}
              >
                {rows.map((r) => (
                  <Cell key={r.stage} fill={r.fill} />
                ))}
              </RechartsFunnel>
            </FunnelChart>
          </ResponsiveContainer>
          {rows.slice(1).map((r, i) =>
            r.share !== null ? (
              <span key={r.stage} className="conv" style={{ top: (i + 1) * ROW - 10 }}>
                {formatPercent(r.share * 100)}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
