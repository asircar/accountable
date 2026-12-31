import type { ClientRect, DroppableContainer } from '@dnd-kit/core';
import { describe, expect, it } from 'vitest';
import { cardId, columnId } from '../src/components/pipeline/announcements';
import { cornerAfterArrow } from '../src/components/pipeline/keyboardMoves';

function rectAt(left: number, top: number, width: number, height: number): ClientRect {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

interface Place {
  id: string;
  rect: ClientRect;
  data: DroppableContainer['data']['current'];
}

const card = (id: number, left: number, top: number): Place => ({
  id: cardId(id),
  rect: rectAt(left, top, 220, 100),
  data: { type: 'card' },
});

const column = (stage: 'new' | 'qualified' | 'proposal', left: number, cardIds: number[]): Place => ({
  id: columnId(stage),
  rect: rectAt(left, 90, 240, 900),
  data: { type: 'container', children: cardIds.map(cardId) },
});

// New has cards 1, 2 and 3, Qualified has card 4 a little lower down, and Proposal is empty.
const BOARD = [
  column('new', 0, [1, 2, 3]),
  card(1, 0, 100),
  card(2, 0, 220),
  card(3, 0, 340),
  column('qualified', 260, [4]),
  card(4, 260, 130),
  column('proposal', 520, []),
];

/** Presses an arrow key with a card held where another one is, or over nothing. */
function press(key: string, { at, over = at }: { at: Place; over?: Place | null }, board = BOARD) {
  return cornerAfterArrow(key, {
    active: { id: 'deal-99', data: { current: undefined }, rect: { current: { initial: null, translated: null } } },
    rect: at.rect,
    overId: over?.id,
    places: board.map(({ id, rect, data }) => ({
      id,
      key: id,
      data: { current: data },
      disabled: false,
      node: { current: null },
      rect: { current: rect },
    })),
    placeRects: new Map(board.map(({ id, rect }) => [id, rect])),
  });
}

describe('where the arrow keys move a card (PIPE-4)', () => {
  it('goes to the next card down or up in the same column', () => {
    expect(press('ArrowDown', { at: card(1, 0, 100) })).toEqual({ x: 0, y: 220 });
    expect(press('ArrowUp', { at: card(3, 0, 340) })).toEqual({ x: 0, y: 220 });
  });

  it('has nowhere to go past the top or the bottom of a column', () => {
    expect(press('ArrowUp', { at: card(1, 0, 100) })).toBeUndefined();
    expect(press('ArrowDown', { at: card(3, 0, 340) })).toBeUndefined();
  });

  it('goes to the nearest card in the next column', () => {
    expect(press('ArrowRight', { at: card(2, 0, 220) })).toEqual({ x: 260, y: 130 });
    expect(press('ArrowLeft', { at: card(4, 260, 130) })).toEqual({ x: 0, y: 100 });
  });

  it('goes just inside a column with no cards', () => {
    expect(press('ArrowRight', { at: card(4, 260, 130) })).toEqual({ x: 532, y: 102 });
  });

  it('has nowhere to go past the first or the last column', () => {
    expect(press('ArrowLeft', { at: card(1, 0, 100) })).toBeUndefined();
    expect(press('ArrowRight', { at: column('proposal', 520, []) })).toBeUndefined();
  });

  it('passes over the card it is already on', () => {
    const betweenOneAndTwo = card(99, 0, 180);
    expect(press('ArrowDown', { at: betweenOneAndTwo, over: null })).toEqual({ x: 0, y: 220 });
    expect(press('ArrowDown', { at: betweenOneAndTwo, over: card(2, 0, 220) })).toEqual({ x: 0, y: 340 });
  });

  it('settles on the card it is over when that is the only one that way', () => {
    expect(press('ArrowDown', { at: card(99, 0, 300), over: card(3, 0, 340) })).toEqual({ x: 0, y: 340 });
  });

  it('ignores any other key', () => {
    expect(press('KeyA', { at: card(2, 0, 220) })).toBeUndefined();
  });
});
