// Pieces the two month charts share: the month axis, and colours from the tokens.

import type { MonthPoint } from '../../lib/dashboard';

export const MIDNIGHT = '#073B4C';
export const SEA_GREEN = '#06D6A0';
export const GRID = '#E3EAEC';
export const MUTED = '#4A6B76';
export const AXIS_TICK = { fill: MUTED, fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 11 };

/** A month on the axis, with the year under January and the first month. */
export function MonthTick({
  x,
  y,
  payload,
  points,
}: {
  x?: number;
  y?: number;
  payload?: { value: string };
  points: MonthPoint[];
}) {
  const point = points.find((p) => p.key === payload?.value);
  if (!point || x === undefined || y === undefined) return null;
  return (
    <g transform={`translate(${x},${y})`}>
      <text x={0} y={0} dy={14} textAnchor="middle" fill={MUTED} fontFamily={AXIS_TICK.fontFamily} fontSize={11}>
        {point.label}
      </text>
      {point.showYear ? (
        <text x={0} y={0} dy={28} textAnchor="middle" fill={MUTED} fontFamily={AXIS_TICK.fontFamily} fontSize={11}>
          {point.year}
        </text>
      ) : null}
    </g>
  );
}
