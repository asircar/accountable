import { describe, expect, it } from 'vitest';
import type { PipelineCard } from '../src/api/types';
import {
  cancelled,
  cardId,
  columnId,
  dropped,
  movedTo,
  parseCardId,
  parseColumnId,
  pickedUp,
  placeOf,
} from '../src/components/pipeline/announcements';
import { columnsFrom, moveCard } from '../src/lib/board';

const make = (id: number, stage: PipelineCard['stage']): PipelineCard => ({
  id,
  name: `Deal ${id}`,
  stage,
  value_cents: 100,
  probability: 5,
  close_date: '2026-12-31',
  position: id,
  is_late: false,
  organization_id: null,
  organization_name: null,
  main_contact_id: null,
  main_contact_name: null,
});

const columns = columnsFrom([make(1, 'proposal'), make(2, 'proposal'), make(3, 'proposal'), make(4, 'negotiation')]);

describe('what a screen reader hears during a move (PIPE-4)', () => {
  it('says where a card is when it is picked up', () => {
    expect(pickedUp('Northgate renewal', placeOf(columns, 2, null)!)).toBe(
      'Picked up Northgate renewal. Proposal, position 2 of 3.',
    );
  });

  it('says where it is after each arrow key, in its own column', () => {
    expect(movedTo('Northgate renewal', placeOf(columns, 1, cardId(3))!)).toBe(
      'Northgate renewal: Proposal, position 3 of 3.',
    );
  });

  it('says where it will go in another column, before and after the board moves it', () => {
    expect(placeOf(columns, 1, cardId(4))).toEqual({ stage: 'negotiation', position: 1, of: 2 });
    expect(placeOf(columns, 1, columnId('won'))).toEqual({ stage: 'won', position: 1, of: 1 });
    const moved = moveCard(columns, 1, 'negotiation', 1, '2026-11-25');
    expect(placeOf(moved, 1, cardId(1))).toEqual({ stage: 'negotiation', position: 2, of: 2 });
  });

  it('says where it was dropped, or that the move was cancelled', () => {
    expect(dropped('Northgate renewal', { stage: 'won', position: 1, of: 7 })).toBe(
      'Dropped Northgate renewal in Won, position 1 of 7.',
    );
    expect(cancelled('Northgate renewal', { stage: 'proposal', position: 2, of: 3 })).toBe(
      "Moving Northgate renewal was cancelled. It's back in Proposal, position 2 of 3.",
    );
  });

  it('reads the ids of cards and columns', () => {
    expect(parseCardId(cardId(42))).toBe(42);
    expect(parseCardId(columnId('won'))).toBeNull();
    expect(parseColumnId(columnId('lost'))).toBe('lost');
    expect(parseColumnId(cardId(1))).toBeNull();
  });
});
