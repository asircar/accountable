// What a screen reader hears while a card is moved (PIPE-4, spec 2.9), such as
// "Picked up Northgate renewal. Proposal, position 3 of 12."

import { findCard, type Columns } from '../../lib/board';
import { stageOf, type Stage } from '../../lib/stages';

export const INSTRUCTIONS =
  'To move a deal, press Space to pick it up. Use the up and down arrow keys to move it within a column, and the left and right arrow keys to move it to another column. Press Space again to drop it, or Escape to cancel. Press Enter to open the deal.';

export const CARD_PREFIX = 'deal-';
export const COLUMN_PREFIX = 'column-';

export function cardId(id: number): string {
  return `${CARD_PREFIX}${id}`;
}

export function columnId(stage: Stage): string {
  return `${COLUMN_PREFIX}${stage}`;
}

export function parseCardId(id: string | number | null | undefined): number | null {
  const text = String(id ?? '');
  return text.startsWith(CARD_PREFIX) ? Number(text.slice(CARD_PREFIX.length)) : null;
}

export function parseColumnId(id: string | number | null | undefined): Stage | null {
  const text = String(id ?? '');
  return text.startsWith(COLUMN_PREFIX) ? (text.slice(COLUMN_PREFIX.length) as Stage) : null;
}

/**
 * Where the moving card is, or will be, when it's over `overId`: a card or a
 * column. Works whether or not the board has already moved it there.
 */
export function placeOf(
  columns: Columns,
  activeId: number,
  overId: string | null,
): { stage: Stage; position: number; of: number } | null {
  const active = findCard(columns, activeId);
  if (!active) return null;
  let stage: Stage | null = parseColumnId(overId);
  let overIndex: number | null = null;
  const overCard = parseCardId(overId);
  if (overCard !== null) {
    const found = findCard(columns, overCard);
    if (found) {
      stage = found.stage;
      overIndex = found.index;
    }
  }
  if (stage === null) stage = active.stage;
  const column = columns[stage];
  // In its own column the card takes the place of the card it's over.
  if (active.stage === stage) return { stage, position: (overIndex ?? active.index) + 1, of: column.length };
  const position = overIndex === null ? column.length + 1 : overIndex + 1;
  return { stage, position, of: column.length + 1 };
}

function where(place: { stage: Stage; position: number; of: number }): string {
  return `${stageOf(place.stage).name}, position ${place.position} of ${place.of}`;
}

export function pickedUp(name: string, place: { stage: Stage; position: number; of: number }): string {
  return `Picked up ${name}. ${where(place)}.`;
}

export function movedTo(name: string, place: { stage: Stage; position: number; of: number }): string {
  return `${name}: ${where(place)}.`;
}

export function dropped(name: string, place: { stage: Stage; position: number; of: number }): string {
  return `Dropped ${name} in ${where(place)}.`;
}

export function cancelled(name: string, place: { stage: Stage; position: number; of: number }): string {
  return `Moving ${name} was cancelled. It's back in ${where(place)}.`;
}
