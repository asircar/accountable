import { describe, expect, it } from 'vitest';
import type { PipelineCard } from '../src/api/types';
import { boardTotals, cardAfterMove, columnsFrom, flatten, moveCard, neighbours } from '../src/lib/board';

const TODAY = '2026-11-25';

function card(
  id: number,
  stage: PipelineCard['stage'],
  value: number,
  extra: Partial<PipelineCard> = {},
): PipelineCard {
  const usual = { new: 5, qualified: 20, proposal: 40, negotiation: 70, won: 100, lost: 0 }[stage];
  return {
    id,
    name: `Deal ${id}`,
    stage,
    value_cents: value * 100,
    probability: usual,
    close_date: '2026-12-31',
    position: id,
    is_late: false,
    organization_id: 1,
    organization_name: 'Acme',
    main_contact_id: null,
    main_contact_name: null,
    ...extra,
  };
}

const cards = [
  card(1, 'new', 10_000),
  card(2, 'new', 20_000),
  card(3, 'proposal', 50_000, { probability: 50 }),
  card(4, 'negotiation', 40_000, { is_late: true, close_date: '2026-11-01' }),
  card(5, 'won', 99_000),
  card(6, 'lost', 77_000),
];

describe('board totals (PIPE-5)', () => {
  it('counts open deals for the board, and every column its own', () => {
    const totals = boardTotals(columnsFrom(cards));
    expect(totals.count).toBe(4);
    expect(totals.valueCents).toBe(12_000_000);
    expect(totals.expectedCents).toBe(50_000 + 100_000 + 2_500_000 + 2_800_000);
    expect(totals.late).toBe(1);
    expect(totals.columns.new).toEqual({ count: 2, valueCents: 3_000_000, expectedCents: 150_000 });
    expect(totals.columns.won).toEqual({ count: 1, valueCents: 9_900_000, expectedCents: 0 });
    expect(totals.columns.lost.count).toBe(1);
    expect(totals.columns.qualified).toEqual({ count: 0, valueCents: 0, expectedCents: 0 });
  });

  it('change as soon as a card moves to another column, using its new stage probability', () => {
    const moved = moveCard(columnsFrom(cards), 1, 'negotiation', 0, TODAY);
    const totals = boardTotals(moved);
    expect(totals.columns.new.count).toBe(1);
    expect(totals.columns.negotiation).toEqual({ count: 2, valueCents: 5_000_000, expectedCents: 2_800_000 + 700_000 });
    expect(totals.valueCents).toBe(12_000_000);
  });

  it('leave Won and Lost out of the open totals, and drop a won card from them', () => {
    const moved = moveCard(columnsFrom(cards), 3, 'won', 0, TODAY);
    const totals = boardTotals(moved);
    expect(totals.count).toBe(3);
    expect(totals.valueCents).toBe(7_000_000);
    expect(totals.columns.won.valueCents).toBe(14_900_000);
  });

  it("don't change when a card moves within its own column", () => {
    const before = boardTotals(columnsFrom(cards));
    const after = boardTotals(moveCard(columnsFrom(cards), 1, 'new', 1, TODAY));
    expect(after).toEqual(before);
  });
});

describe('a card after a move', () => {
  it("takes the new stage's usual probability, even when one was set by hand (DEAL-4)", () => {
    expect(cardAfterMove(cards[2], 'negotiation', TODAY).probability).toBe(70);
  });

  it('is 100% and closes today when won, 0% when lost (DEAL-5, concern 10)', () => {
    const won = cardAfterMove(cards[3], 'won', TODAY);
    expect([won.probability, won.close_date, won.is_late]).toEqual([100, TODAY, false]);
    expect(cardAfterMove(cards[0], 'lost', TODAY).probability).toBe(0);
  });

  it('is late again when reopened with a past close date', () => {
    const reopened = cardAfterMove(card(9, 'lost', 1000, { close_date: '2026-11-02' }), 'qualified', TODAY);
    expect(reopened.is_late).toBe(true);
    expect(reopened.close_date).toBe('2026-11-02');
  });

  it('is unchanged within its own column', () => {
    expect(cardAfterMove(cards[2], 'proposal', TODAY)).toBe(cards[2]);
  });
});

describe('moving cards and their neighbours (PIPE-3)', () => {
  it('moves a card to any place in a column', () => {
    const moved = moveCard(columnsFrom(cards), 3, 'new', 1, TODAY);
    expect(moved.new.map((c) => c.id)).toEqual([1, 3, 2]);
    expect(moved.proposal).toEqual([]);
    expect(flatten(moved).map((c) => c.id)).toEqual([1, 3, 2, 4, 5, 6]);
  });

  it('sends the cards above and below for a drop at the top, middle and bottom', () => {
    const top = moveCard(columnsFrom(cards), 3, 'new', 0, TODAY);
    expect(neighbours(top, 3)).toEqual({ stage: 'new', after_id: null, before_id: 1 });
    const middle = moveCard(columnsFrom(cards), 3, 'new', 1, TODAY);
    expect(neighbours(middle, 3)).toEqual({ stage: 'new', after_id: 1, before_id: 2 });
    const bottom = moveCard(columnsFrom(cards), 3, 'new', 5, TODAY);
    expect(neighbours(bottom, 3)).toEqual({ stage: 'new', after_id: 2, before_id: null });
    const alone = moveCard(columnsFrom(cards), 1, 'qualified', 0, TODAY);
    expect(neighbours(alone, 1)).toEqual({ stage: 'qualified', after_id: null, before_id: null });
  });

  it("leaves the board alone when the card isn't on it any more", () => {
    const columns = columnsFrom(cards);
    expect(moveCard(columns, 99, 'won', 0, TODAY)).toBe(columns);
    expect(neighbours(columns, 99)).toBeNull();
  });
});
