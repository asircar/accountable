// The pipeline board's logic, as plain functions so it can be tested: the columns,
// their instant totals (PIPE-5), what a move changes on a card, and which cards a
// dropped card lands between (PIPE-3).

import type { PipelineCard } from '../api/types';
import { isOpen, probabilityFor, STAGES, usualProbability, type Stage } from './stages';

export type Columns = Record<Stage, PipelineCard[]>;

export function emptyColumns(): Columns {
  return { new: [], qualified: [], proposal: [], negotiation: [], won: [], lost: [] };
}

/** Cards grouped by stage, keeping the order they came in (the server sends them by position). */
export function columnsFrom(cards: PipelineCard[]): Columns {
  const columns = emptyColumns();
  for (const card of cards) columns[card.stage].push(card);
  return columns;
}

export function flatten(columns: Columns): PipelineCard[] {
  return STAGES.flatMap((s) => columns[s.key]);
}

export interface ColumnTotals {
  count: number;
  valueCents: number;
  expectedCents: number;
}

export interface BoardTotals {
  count: number;
  valueCents: number;
  expectedCents: number;
  late: number;
  columns: Record<Stage, ColumnTotals>;
}

/** Expected revenue is value times probability, for open deals only (DEAL-9). */
export function expectedCents(card: Pick<PipelineCard, 'value_cents' | 'probability' | 'stage'>): number {
  return isOpen(card.stage) ? Math.round((card.value_cents * card.probability) / 100) : 0;
}

/** The board's totals count open deals only; each column has its own (PIPE-5). */
export function boardTotals(columns: Columns): BoardTotals {
  const result: BoardTotals = {
    count: 0,
    valueCents: 0,
    expectedCents: 0,
    late: 0,
    columns: {} as Record<Stage, ColumnTotals>,
  };
  for (const stage of STAGES) {
    const cards = columns[stage.key];
    const column = {
      count: cards.length,
      valueCents: cards.reduce((sum, c) => sum + c.value_cents, 0),
      expectedCents: cards.reduce((sum, c) => sum + expectedCents(c), 0),
    };
    result.columns[stage.key] = column;
    if (stage.open) {
      result.count += column.count;
      result.valueCents += column.valueCents;
      result.expectedCents += column.expectedCents;
      result.late += cards.filter((c) => c.is_late).length;
    }
  }
  return result;
}

/**
 * A card as it looks after moving to another stage, before the server replies:
 * the new stage's usual probability, today's close date for Won or Lost, and late
 * again worked out (DEAL-4, DEAL-5, DEAL-8). The server's reply always wins.
 */
export function cardAfterMove(card: PipelineCard, stage: Stage, today: string): PipelineCard {
  if (card.stage === stage) return card;
  const closed = !isOpen(stage);
  const closeDate = closed ? today : card.close_date;
  return {
    ...card,
    stage,
    probability: probabilityFor(stage, usualProbability(stage)),
    close_date: closeDate,
    is_late: !closed && closeDate < today,
  };
}

export function findCard(columns: Columns, id: number): { stage: Stage; index: number } | null {
  for (const stage of STAGES) {
    const index = columns[stage.key].findIndex((c) => c.id === id);
    if (index >= 0) return { stage: stage.key, index };
  }
  return null;
}

/** Moves a card to a place in a column (the same one or another). */
export function moveCard(columns: Columns, id: number, toStage: Stage, toIndex: number, today: string): Columns {
  const from = findCard(columns, id);
  if (!from) return columns;
  const card = columns[from.stage][from.index];
  const next: Columns = { ...columns, [from.stage]: columns[from.stage].filter((c) => c.id !== id) };
  const target = [...next[toStage]];
  const index = Math.max(0, Math.min(toIndex, target.length));
  target.splice(index, 0, cardAfterMove(card, toStage, today));
  next[toStage] = target;
  return next;
}

/** The cards just above and below a card, which is what the server needs to place it (spec 2.3). */
export function neighbours(
  columns: Columns,
  id: number,
): { stage: Stage; after_id: number | null; before_id: number | null } | null {
  const at = findCard(columns, id);
  if (!at) return null;
  const column = columns[at.stage];
  return {
    stage: at.stage,
    after_id: at.index > 0 ? column[at.index - 1].id : null,
    before_id: at.index < column.length - 1 ? column[at.index + 1].id : null,
  };
}
