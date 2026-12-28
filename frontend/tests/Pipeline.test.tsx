import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { PipelineCard } from '../src/api/types';
import { makeCard, makeDeal, makePipeline, TODAY } from './records';
import { fakeApi, renderAt } from './render';

const atlas = makeCard({ id: 1, name: 'Atlas renewal', stage: 'new', value_cents: 1_000_000, probability: 5 });
const birch = makeCard({ id: 2, name: 'Birch renewal', stage: 'new', value_cents: 2_000_000, probability: 5 });
const cedar = makeCard({ id: 3, name: 'Cedar renewal', stage: 'new', value_cents: 3_000_000, probability: 5 });
const delta = makeCard({ id: 4, name: 'Delta renewal', stage: 'qualified', value_cents: 4_000_000, probability: 20 });
const elm = makeCard({ id: 5, name: 'Elm renewal', stage: 'won', value_cents: 5_000_000, probability: 100 });
const CARDS = [atlas, birch, cedar, delta, elm];

type MoveReply = { status: number; body?: unknown };

/**
 * A server with these cards on its board. Once it has replied to a move, its
 * board is `after`.
 */
function serveBoard({
  move = () => ({ status: 200, body: makeDeal() }),
  after = CARDS,
}: { move?: () => MoveReply | Promise<MoveReply>; after?: PipelineCard[] } = {}) {
  let cards = CARDS;
  const answerMove = async () => {
    const reply = await move();
    cards = after;
    return reply;
  };
  const requests = fakeApi({
    'GET /api/pipeline': () => ({ status: 200, body: makePipeline(cards) }),
    'POST /api/deals/1/move': answerMove,
    'POST /api/deals/2/move': answerMove,
    'POST /api/deals/4/move': answerMove,
    'GET /api/deals/1': makeDeal({ id: 1, name: 'Atlas renewal' }),
  });
  return { moves: () => requests.filter((r) => r.method === 'POST') };
}

async function showBoard() {
  const { router } = renderAt('/pipeline');
  await screen.findByRole('button', { name: /^Atlas renewal/ });
  return router;
}

const column = (stage: string) => screen.getByRole('region', { name: stage });
const dealsAt = (stage: string) =>
  within(column(stage))
    .queryAllByText(/renewal$/)
    .map((name) => name.textContent);
const card = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const totals = () => screen.getByRole('region', { name: 'Board totals' });

/** Presses keys one at a time, waiting to hear what each one did. */
async function pressAndHear(steps: [key: string, heard: string | RegExp][]) {
  for (const [key, heard] of steps) {
    await userEvent.keyboard(key);
    expect(await screen.findByText(heard)).toBeInTheDocument();
  }
}

// In tests the columns are 260 apart, and the cards in each are 100 tall and 120 apart, from 100 down.
const inColumn = (index: number, y: number) => ({ clientX: index * 260 + 20, clientY: y });
type Point = ReturnType<typeof inColumn>;

/** Drags a card with the mouse to a place on the board, and returns a function that lets go of it there. */
async function dragOver(name: string, from: Point, to: Point) {
  const user = userEvent.setup();
  await user.pointer([
    { keys: '[MouseLeft>]', target: card(name), coords: from },
    { target: document.body, coords: { ...from, clientX: from.clientX + 10 } },
  ]);
  await screen.findByText(new RegExp(`^Picked up ${name}`));
  await user.pointer({ target: document.body, coords: to });
  await screen.findByText(new RegExp(`^${name}: `));
  return () => user.pointer({ keys: '[/MouseLeft]', target: document.body, coords: to });
}

async function dragTo(name: string, from: Point, to: Point) {
  const letGo = await dragOver(name, from, to);
  await letGo();
  await screen.findByText(new RegExp(`^Dropped ${name}`));
}

describe('the pipeline board', () => {
  it('has a column for each stage, with its deals and totals (PIPE-1, PIPE-5)', async () => {
    serveBoard();
    await showBoard();
    expect(dealsAt('New')).toEqual(['Atlas renewal', 'Birch renewal', 'Cedar renewal']);
    expect(column('New')).toHaveTextContent('$60,000');
    expect(column('New')).toHaveTextContent('$3,000 expected');
    expect(within(column('New')).getByLabelText('3 deals')).toBeInTheDocument();
    expect(within(column('Qualified')).getByLabelText('1 deal')).toBeInTheDocument();
    expect(dealsAt('Won')).toEqual(['Elm renewal']);
    expect(column('Won')).toHaveTextContent('Last 30 days');
    for (const stage of ['Proposal', 'Negotiation', 'Lost']) expect(column(stage)).toHaveTextContent('No deals');
    // Won deals don't count towards the board's totals.
    expect(totals()).toHaveTextContent('Open pipeline$100,000');
    expect(totals()).toHaveTextContent('Expected revenue$11,000');
    expect(totals()).toHaveTextContent('Open deals4');
    expect(totals()).toHaveTextContent('Running late0');
  });

  it("shows what's known about each deal, and that it's late (PIPE-2, DEAL-8)", async () => {
    fakeApi({
      'GET /api/pipeline': makePipeline([
        makeCard({ name: 'Northgate renewal', is_late: true, close_date: '2026-11-01' }),
        makeCard({ id: 10, name: 'Walk-in order', organization_name: null, main_contact_name: null }),
      ]),
    });
    renderAt('/pipeline');
    const late = await screen.findByRole('button', { name: /^Northgate renewal/ });
    for (const text of ['Northgate Logistics', '$48,000', '40%', 'Late', 'Nov 1, 2026', 'Main contact: Dana Ortiz'])
      expect(within(late).getByText(text)).toBeInTheDocument();
    expect(totals()).toHaveTextContent('Running late1');
    const walkIn = card('Walk-in order');
    expect(within(walkIn).getByText('No organization')).toBeInTheDocument();
    expect(within(walkIn).queryByText(/Main contact/)).toBeNull();
    expect(within(walkIn).queryByText('Late')).toBeNull();
  });

  it("says it's loading, then what to do if the board can't be loaded", async () => {
    fakeApi({ 'GET /api/pipeline': () => ({ status: 500 }) });
    renderAt('/pipeline');
    expect(screen.getByText('Loading the board…')).toBeInTheDocument();
    expect(await screen.findByText(/^The board couldn't be loaded/)).toBeInTheDocument();
    expect(screen.queryByText('Loading the board…')).toBeNull();
  });

  it.each([
    ['Add deal', 'New'],
    ['Add a deal at Negotiation', 'Negotiation'],
  ])('"%s" adds a deal at %s (PIPE-6)', async (button, stage) => {
    serveBoard();
    await showBoard();
    await userEvent.click(screen.getByRole('button', { name: button }));
    const dialog = await screen.findByRole('dialog', { name: 'Add deal' });
    expect(within(dialog).getByRole('button', { name: /Stage$/ })).toHaveTextContent(stage);
  });

  it('opens a deal with a click, or with Enter (PIPE-2)', async () => {
    serveBoard();
    const router = await showBoard();
    await userEvent.click(card('Atlas renewal'));
    expect(router.state.location.pathname).toBe('/deals/1');

    await router.navigate('/pipeline');
    (await screen.findByRole('button', { name: /^Delta renewal/ })).focus();
    await userEvent.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/deals/4');
  });
});

describe('moving a card with the keyboard (PIPE-4)', () => {
  it('tells a screen reader that a card is a button that can be dragged, and how', async () => {
    serveBoard();
    await showBoard();
    expect(card('Atlas renewal')).toHaveAttribute('aria-roledescription', 'draggable deal');
    expect(card('Atlas renewal')).toHaveAccessibleDescription(
      /press Space to pick it up.*Press Enter to open the deal/,
    );
  });

  it('moves it within its column, says where it is at each step, and keeps focus on it', async () => {
    const { moves } = serveBoard({ after: [birch, cedar, atlas, delta, elm] });
    const router = await showBoard();
    card('Atlas renewal').focus();
    await pressAndHear([
      [' ', 'Picked up Atlas renewal. New, position 1 of 3.'],
      ['{ArrowDown}', 'Atlas renewal: New, position 2 of 3.'],
      ['{ArrowDown}', 'Atlas renewal: New, position 3 of 3.'],
      ['{Enter}', 'Dropped Atlas renewal in New, position 3 of 3.'],
    ]);
    await waitFor(() => expect(dealsAt('New')).toEqual(['Birch renewal', 'Cedar renewal', 'Atlas renewal']));
    expect(moves()).toEqual([
      { method: 'POST', path: '/api/deals/1/move', query: {}, body: { stage: 'new', after_id: 3, before_id: null } },
    ]);
    await waitFor(() => expect(card('Atlas renewal')).toHaveFocus());
    // Enter dropped the card, and didn't open it.
    expect(router.state.location.pathname).toBe('/pipeline');
  });

  it('moves it to another column, then on to an empty one', async () => {
    const { moves } = serveBoard({ after: [birch, cedar, delta, { ...atlas, stage: 'proposal' }, elm] });
    await showBoard();
    card('Atlas renewal').focus();
    await pressAndHear([
      [' ', 'Picked up Atlas renewal. New, position 1 of 3.'],
      ['{ArrowRight}', /^Atlas renewal: Qualified, position/],
      ['{ArrowRight}', 'Atlas renewal: Proposal, position 1 of 1.'],
      [' ', 'Dropped Atlas renewal in Proposal, position 1 of 1.'],
    ]);
    await waitFor(() => expect(dealsAt('Proposal')).toEqual(['Atlas renewal']));
    expect(dealsAt('New')).toEqual(['Birch renewal', 'Cedar renewal']);
    expect(dealsAt('Qualified')).toEqual(['Delta renewal']);
    expect(moves().map((m) => m.body)).toEqual([{ stage: 'proposal', after_id: null, before_id: null }]);
    await waitFor(() => expect(card('Atlas renewal')).toHaveFocus());
  });

  it('puts it back on Escape, without telling the server', async () => {
    const { moves } = serveBoard();
    await showBoard();
    card('Atlas renewal').focus();
    await pressAndHear([
      [' ', 'Picked up Atlas renewal. New, position 1 of 3.'],
      ['{ArrowRight}', /^Atlas renewal: Qualified, position/],
      ['{Escape}', "Moving Atlas renewal was cancelled. It's back in New, position 1 of 3."],
    ]);
    expect(dealsAt('New')).toEqual(['Atlas renewal', 'Birch renewal', 'Cedar renewal']);
    expect(dealsAt('Qualified')).toEqual(['Delta renewal']);
    expect(moves()).toEqual([]);
    await waitFor(() => expect(card('Atlas renewal')).toHaveFocus());
  });

  it("doesn't tell the server about a card dropped where it was", async () => {
    const { moves } = serveBoard();
    await showBoard();
    card('Birch renewal').focus();
    await pressAndHear([
      [' ', 'Picked up Birch renewal. New, position 2 of 3.'],
      [' ', 'Dropped Birch renewal in New, position 2 of 3.'],
    ]);
    expect(dealsAt('New')).toEqual(['Atlas renewal', 'Birch renewal', 'Cedar renewal']);
    expect(moves()).toEqual([]);
  });
});

describe('dragging a card with the mouse (PIPE-3)', () => {
  it.each([
    ['above', 110, { stage: 'qualified', after_id: null, before_id: 4 }, ['Atlas renewal', 'Delta renewal']],
    ['below', 400, { stage: 'qualified', after_id: 4, before_id: null }, ['Delta renewal', 'Atlas renewal']],
  ])('drops it %s a card in another column', async (_where, y, sent, order) => {
    let reply!: () => void;
    const held = new Promise<MoveReply>((resolve) => {
      reply = () => resolve({ status: 200, body: makeDeal() });
    });
    const moved = { ...atlas, stage: 'qualified' as const, probability: 20 };
    const { moves } = serveBoard({
      move: () => held,
      after: [birch, cedar, ...(y === 110 ? [moved, delta] : [delta, moved]), elm],
    });
    await showBoard();
    await dragTo('Atlas renewal', inColumn(0, 110), inColumn(1, y));

    // The board and its totals change before the server replies (PIPE-5).
    await waitFor(() => expect(dealsAt('Qualified')).toEqual(order));
    expect(dealsAt('New')).toEqual(['Birch renewal', 'Cedar renewal']);
    expect(column('Qualified')).toHaveTextContent('$50,000');
    expect(column('Qualified')).toHaveTextContent('$10,000 expected');
    expect(totals()).toHaveTextContent('Expected revenue$12,500');
    await waitFor(() => expect(moves().map((m) => m.body)).toEqual([sent]));

    reply();
    await waitFor(() => expect(dealsAt('Qualified')).toEqual(order));
  });

  it("goes by the nearest card when it's dropped on a column's heading", async () => {
    const { moves } = serveBoard({ after: [birch, cedar, { ...atlas, stage: 'qualified' }, delta, elm] });
    await showBoard();
    await dragTo('Atlas renewal', inColumn(0, 110), inColumn(1, 20));
    await waitFor(() => expect(dealsAt('Qualified')).toEqual(['Atlas renewal', 'Delta renewal']));
    expect(moves().map((m) => m.body)).toEqual([{ stage: 'qualified', after_id: null, before_id: 4 }]);
  });

  it("leaves a faded copy in the card's old place while it's over another column", async () => {
    serveBoard({ after: [atlas, cedar, { ...birch, stage: 'qualified' }, delta, elm] });
    await showBoard();
    const letGo = await dragOver('Birch renewal', inColumn(0, 230), inColumn(1, 110));
    expect(dealsAt('New')).toEqual(['Atlas renewal', 'Birch renewal', 'Cedar renewal']);
    // It's only for show: the column counts its own two cards, and there's no button for it.
    expect(within(column('New')).getByLabelText('2 deals')).toBeInTheDocument();
    expect(within(column('New')).queryByRole('button', { name: /^Birch renewal/ })).toBeNull();
    await letGo();
    await waitFor(() => expect(dealsAt('New')).toEqual(['Atlas renewal', 'Cedar renewal']));
  });

  it('puts a card back when the server refuses the move, and the next move starts from there (PIPE-7)', async () => {
    serveBoard({ move: () => ({ status: 422, body: { detail: 'The cards around the drop have moved.' } }) });
    await showBoard();
    await dragTo('Atlas renewal', inColumn(0, 110), inColumn(1, 250));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Atlas renewal couldn't be moved, so it went back. The cards around the drop have moved.",
    );
    await waitFor(() => expect(dealsAt('New')).toEqual(['Atlas renewal', 'Birch renewal', 'Cedar renewal']));
    expect(dealsAt('Qualified')).toEqual(['Delta renewal']);

    card('Atlas renewal').focus();
    await pressAndHear([
      [' ', 'Picked up Atlas renewal. New, position 1 of 3.'],
      ['{ArrowDown}', 'Atlas renewal: New, position 2 of 3.'],
      ['{Escape}', "Moving Atlas renewal was cancelled. It's back in New, position 1 of 3."],
    ]);
  });

  it('closes a deal dropped in Won today, and says who became a customer (DEAL-5, DEAL-6, PIPE-8)', async () => {
    const won = { ...delta, stage: 'won' as const, probability: 100, close_date: TODAY };
    serveBoard({
      move: () => ({
        status: 200,
        body: makeDeal({ ...won, became_customer: { id: 7, name: 'Dana Ortiz' } }),
      }),
      after: [atlas, birch, cedar, won, elm],
    });
    await showBoard();
    await dragTo('Delta renewal', inColumn(1, 110), inColumn(4, 110));
    expect(await screen.findByText('Delta renewal won. Dana Ortiz is now a customer.')).toBeInTheDocument();
    expect(dealsAt('Won')).toEqual(['Delta renewal', 'Elm renewal']);
    expect(card('Delta renewal')).toHaveTextContent('100%');
    expect(card('Delta renewal')).toHaveTextContent('Nov 25, 2026');
    expect(totals()).toHaveTextContent('Open deals3');
  });
});
