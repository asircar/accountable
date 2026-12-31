// Deals won each month, in the Won colour, with this month in Sea Green (DASH-3).

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Dashboard } from '../../api/types';
import { monthSeries, niceAxis, type MonthPoint } from '../../lib/dashboard';
import { formatMoney, plural } from '../../lib/format';
import { AXIS_TICK, GRID, MIDNIGHT, MonthTick, SEA_GREEN } from './charts';

function WonTip({ active, payload }: { active?: boolean; payload?: { payload: MonthPoint }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="chart-tip">
      {point.label} {point.year}
      <br />
      <b>{plural(point.won, 'deal')}</b> won, {formatMoney(point.revenueCents)}
    </div>
  );
}

export function WonChart({ data }: { data: Dashboard }) {
  const points = monthSeries(data.months);
  const axis = niceAxis(Math.max(...points.map((p) => p.won)));
  return (
    <section className="panel" aria-labelledby="won-title">
      <div className="panel-head">
        <div>
          <h2 id="won-title">Deals won each month</h2>
          <p className="sub">Last 12 months</p>
        </div>
      </div>
      <div className="chart" role="figure" aria-label="Bar chart of deals won each month for the last 12 months">
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={points} margin={{ top: 18, right: 4, left: 0, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={GRID} />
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
              axisLine={false}
              tickLine={false}
              width={26}
              tickMargin={4}
              tick={AXIS_TICK}
            />
            <Tooltip content={<WonTip />} cursor={{ fill: 'rgba(7, 59, 76, 0.05)' }} isAnimationActive={false} />
            <Bar dataKey="won" name="Deals won" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false}>
              {points.map((p) => (
                <Cell key={p.key} fill={p.current ? SEA_GREEN : MIDNIGHT} />
              ))}
              <LabelList
                dataKey="won"
                content={(props: {
                  x?: number | string;
                  y?: number | string;
                  width?: number | string;
                  index?: number;
                }) =>
                  props.index === points.length - 1 ? (
                    <text
                      x={Number(props.x) + Number(props.width) / 2}
                      y={Number(props.y) - 8}
                      textAnchor="middle"
                      className="end-label"
                    >
                      {points[props.index].won} so far
                    </text>
                  ) : null
                }
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
