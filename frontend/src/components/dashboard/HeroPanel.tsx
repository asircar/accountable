// This month's revenue as the large figure, the other headline figures under it,
// and the revenue line beside them (DASH-1, DASH-2).

import { Link } from 'react-router';
import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type GridLineTypeFunctionProps,
} from 'recharts';
import type { Dashboard } from '../../api/types';
import { bestMonth, change, monthSeries, niceAxis, type MonthPoint } from '../../lib/dashboard';
import { formatCount, formatMoney, formatMoneyShort, formatMonthLong, plural } from '../../lib/format';
import { Icon } from '../Icon';
import { AXIS_TICK, GRID, MIDNIGHT, MonthTick, SEA_GREEN } from './charts';

function RevenueTip({ active, payload }: { active?: boolean; payload?: { payload: MonthPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="chart-tip">
      {point.label} {point.year}
      <br />
      <b>{formatMoney(point.revenueCents)}</b> from {plural(point.won, 'deal')}
    </div>
  );
}

export function HeroPanel({ data }: { data: Dashboard }) {
  const h = data.headline;
  const points = monthSeries(data.months);
  const best = bestMonth(points);
  const axis = niceAxis(Math.max(...points.map((p) => p.revenue)), 6);
  const lastMonth = formatMonthLong(data.months[data.months.length - 2].month);
  const delta = change(h.revenue_this_month_cents, h.revenue_last_month_cents);

  return (
    <section className="panel hero grid" aria-labelledby="hero-label">
      <div>
        <h2 className="hero-label" id="hero-label">
          Revenue won this month
        </h2>
        <div className="hero-value" data-testid="revenue-this-month">
          {formatMoney(h.revenue_this_month_cents)}
        </div>
        <div className="hero-delta">
          {delta ? (
            <>
              <Icon name={delta.up ? 'up' : 'down'} size={16} className={delta.up ? 'up' : 'down'} />
              <span>
                <b>{delta.percent}%</b> {delta.up ? 'up' : 'down'} on {lastMonth}'s{' '}
                {formatMoney(h.revenue_last_month_cents)}
              </span>
            </>
          ) : (
            <span>
              {lastMonth}: {formatMoney(h.revenue_last_month_cents)}
            </span>
          )}
        </div>
        <div className="figures">
          <Link className="figure" to="/deals?sort=close_date&dir=desc">
            <span className="label">Deals won this month</span>
            <span className="value" data-testid="deals-won-this-month">
              {formatCount(h.deals_won_this_month)}
              <small>
                {formatCount(h.deals_won_last_month)} in {lastMonth}
              </small>
            </span>
          </Link>
          <Link className="figure" to="/pipeline">
            <span className="label">Open pipeline</span>
            <span className="value" data-testid="open-pipeline">
              {formatMoney(h.open_pipeline_cents)}
              <small>{plural(h.open_deal_count, 'deal')}</small>
            </span>
          </Link>
          <Link className="figure" to="/pipeline">
            <span className="label">Expected revenue</span>
            <span className="value" data-testid="expected-revenue">
              {formatMoney(h.expected_cents)}
            </span>
          </Link>
        </div>
      </div>
      <div>
        <div className="panel-head tight">
          <div>
            <h3>Revenue won each month</h3>
            <p className="sub">Last 12 months, by close date</p>
          </div>
        </div>
        <div className="chart" role="figure" aria-label="Line chart of revenue won each month for the last 12 months">
          <ResponsiveContainer width="100%" height={290}>
            <AreaChart data={points} margin={{ top: 14, right: 64, left: 0, bottom: 0 }} accessibilityLayer>
              {/* As in the mockup, the gridlines run on past this month, under its label. */}
              <CartesianGrid
                vertical={false}
                horizontal={(line: GridLineTypeFunctionProps) => (
                  <line key={line.key} x1={line.x1} x2={line.x2 + 24} y1={line.y1} y2={line.y2} stroke={GRID} />
                )}
              />
              <XAxis
                dataKey="key"
                tickLine={false}
                axisLine={false}
                interval={0}
                height={38}
                tickMargin={0}
                tick={<MonthTick points={points} />}
              />
              <YAxis
                domain={[0, axis.max]}
                ticks={axis.ticks}
                tickFormatter={(v: number) => formatMoneyShort(v * 100)}
                axisLine={false}
                tickLine={false}
                width={52}
                tickMargin={4}
                tick={AXIS_TICK}
              />
              <Tooltip content={<RevenueTip />} cursor={{ stroke: '#CDD8DB' }} isAnimationActive={false} />
              <Area
                type="linear"
                dataKey="revenue"
                name="Revenue won"
                stroke={MIDNIGHT}
                strokeWidth={2}
                fill={MIDNIGHT}
                fillOpacity={0.06}
                isAnimationActive={false}
                dot={(props: { cx?: number; cy?: number; index?: number }) => {
                  const current = props.index === points.length - 1;
                  return (
                    <circle
                      key={`dot-${props.index}`}
                      cx={props.cx}
                      cy={props.cy}
                      r={current ? 5.5 : 4}
                      fill={current ? SEA_GREEN : MIDNIGHT}
                      stroke="#fff"
                      strokeWidth={2}
                    />
                  );
                }}
                activeDot={{ r: 6, fill: MIDNIGHT, stroke: '#fff', strokeWidth: 2 }}
              >
                <LabelList
                  dataKey="revenue"
                  content={(props: { x?: number | string; y?: number | string; index?: number }) => {
                    const { index } = props;
                    const x = Number(props.x);
                    const y = Number(props.y);
                    if (index === points.length - 1)
                      return (
                        <text x={x + 12} y={y + 4} className="end-label">
                          {formatMoneyShort(points[index].revenueCents)}
                        </text>
                      );
                    if (index === best)
                      return (
                        <text x={x} y={y - 12} textAnchor="middle" className="end-label">
                          {formatMoneyShort(points[index].revenueCents)}
                        </text>
                      );
                    return null;
                  }}
                />
              </Area>
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
