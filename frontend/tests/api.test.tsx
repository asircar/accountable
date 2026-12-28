// What the app asks the server for, and what it does with the replies, for the
// parts that take more than one request to see.

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useDeleteActivity, useLogActivity, useTimeline, useUpdateActivity } from '../src/api/activities';
import { useContactSearch, useSaveContact } from '../src/api/contacts';
import { useDashboard } from '../src/api/dashboard';
import { useSaveDeal } from '../src/api/deals';
import { useOrganizationSearch, useSaveOrganization } from '../src/api/organizations';
import { useMoveDeal, usePipeline } from '../src/api/pipeline';
import type { Pipeline } from '../src/api/types';
import {
  makeActivity,
  makeCard,
  makeContact,
  makeDashboard,
  makeDeal,
  makeOrganization,
  makePage,
  makePipeline,
} from './records';
import { fakeApi } from './render';

function runHook<T>(hook: () => T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(hook, { wrapper }).result;
}

describe('moving a deal on the board', () => {
  const board = makePipeline([makeCard({ id: 9, stage: 'proposal' }), makeCard({ id: 10, stage: 'won' })]);
  const moved = [makeCard({ id: 10, stage: 'won' }), makeCard({ id: 9, stage: 'won' })];
  const move = { id: 9, stage: 'won' as const, after_id: 10, before_id: null, optimistic: moved };
  const stages = (pipeline?: Pipeline) => pipeline?.items.map((card) => [card.id, card.stage]);

  async function openBoard(answers: Parameters<typeof fakeApi>[0]) {
    const requests = fakeApi({ 'GET /api/pipeline': board, ...answers });
    const app = runHook(() => ({ pipeline: usePipeline(), mover: useMoveDeal() }));
    await waitFor(() => expect(app.current.pipeline.data).toEqual(board));
    return { requests, app };
  }

  it('shows the move before the server replies (PIPE-5)', async () => {
    const { requests, app } = await openBoard({ 'POST /api/deals/9/move': () => new Promise(() => {}) });
    act(() => app.current.mover.mutate(move));
    await waitFor(() =>
      expect(stages(app.current.pipeline.data)).toEqual([
        [10, 'won'],
        [9, 'won'],
      ]),
    );
    expect(requests.at(-1)).toMatchObject({
      method: 'POST',
      path: '/api/deals/9/move',
      body: { stage: 'won', after_id: 10, before_id: null },
    });
  });

  it("puts the card back when the server refuses, even if the board can't be loaded again (PIPE-7)", async () => {
    let refused = false;
    const { app } = await openBoard({
      'GET /api/pipeline': () => (refused ? { status: 500 } : { status: 200, body: board }),
      'POST /api/deals/9/move': () => {
        refused = true;
        return { status: 409, body: { detail: 'The board has changed.' } };
      },
    });
    act(() => app.current.mover.mutate(move));
    await waitFor(() => expect(app.current.mover.error).toMatchObject({ message: 'The board has changed.' }));
    expect(app.current.pipeline.data).toEqual(board);
  });

  it("takes the server's board once it has moved", async () => {
    let served = board;
    const { app } = await openBoard({
      'GET /api/pipeline': () => ({ status: 200, body: served }),
      'POST /api/deals/9/move': () => {
        served = makePipeline([makeCard({ id: 9, stage: 'won', close_date: '2026-11-25' })]);
        return { status: 200, body: makeDeal({ stage: 'won' }) };
      },
    });
    act(() => app.current.mover.mutate(move));
    await waitFor(() => expect(stages(app.current.pipeline.data)).toEqual([[9, 'won']]));
  });
});

describe('a timeline', () => {
  it('loads older entries from where the last page ended', async () => {
    const [newest, older] = [makeActivity({ id: 2 }), makeActivity({ id: 1 })];
    const requests = fakeApi({
      'GET /api/deals/9/timeline': ({ query }) => ({
        status: 200,
        body: query.before
          ? { items: [older], next_before: null }
          : { items: [newest], next_before: '2026-11-24T15:30:00,2' },
      }),
    });
    const timeline = runHook(() => useTimeline({ kind: 'deal', id: 9 }));
    await waitFor(() => expect(timeline.current.hasNextPage).toBe(true));
    await act(() => timeline.current.fetchNextPage());
    await waitFor(() => expect(timeline.current.data?.pages.flatMap((page) => page.items)).toEqual([newest, older]));
    expect(timeline.current.hasNextPage).toBe(false);
    expect(requests[1].query).toEqual({ before: '2026-11-24T15:30:00,2' });
  });

  it('logs an activity on the contact or deal it belongs to, then shows it', async () => {
    const note = { kind: 'note' as const, description: 'Met.', occurred_at: '2026-11-25T10:00', follow_up_date: null };
    let items = [makeActivity({ id: 1 })];
    const requests = fakeApi({
      'GET /api/contacts/7/timeline': () => ({ status: 200, body: { items, next_before: null } }),
      'POST /api/activities': () => {
        items = [makeActivity({ id: 2, ...note }), ...items];
        return { status: 201, body: items[0] };
      },
    });
    const app = runHook(() => ({
      timeline: useTimeline({ kind: 'contact', id: 7 }),
      onContact: useLogActivity({ kind: 'contact', id: 7 }),
      onDeal: useLogActivity({ kind: 'deal', id: 9 }),
    }));
    await waitFor(() => expect(app.current.timeline.data?.pages[0].items).toHaveLength(1));
    await act(() => app.current.onContact.mutateAsync(note));
    await waitFor(() => expect(app.current.timeline.data?.pages[0].items).toEqual(items));
    await act(() => app.current.onDeal.mutateAsync(note));
    expect(requests.filter((r) => r.method === 'POST').map((r) => r.body)).toEqual([
      { ...note, contact_id: 7 },
      { ...note, deal_id: 9 },
    ]);
  });

  it('changes only what was changed, and deletes', async () => {
    const requests = fakeApi({
      'PATCH /api/activities/1': () => ({ status: 200, body: makeActivity({ follow_up_done: true }) }),
      'DELETE /api/activities/1': () => ({ status: 204 }),
    });
    const app = runHook(() => ({ update: useUpdateActivity(), remove: useDeleteActivity() }));
    await act(() => app.current.update.mutateAsync({ id: 1, values: { follow_up_done: true } }));
    await act(() => app.current.remove.mutateAsync(1));
    expect(requests).toMatchObject([
      { method: 'PATCH', path: '/api/activities/1', body: { follow_up_done: true } },
      { method: 'DELETE', path: '/api/activities/1' },
    ]);
  });
});

describe('adding a record', () => {
  it('sends it as a new organization, contact or deal', async () => {
    const organization = { name: 'Bluebird Bakery', website: null, industry: 'Food', notes: null };
    const contact = {
      name: 'Robin Vega',
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: 'lead' as const,
    };
    const deal = {
      name: 'Fleet tracking',
      organization_id: 1,
      main_contact_id: null,
      stage: 'new' as const,
      value_cents: 500_000,
      probability: 5,
      close_date: '2026-12-25',
    };
    const requests = fakeApi({
      'POST /api/organizations': () => ({ status: 201, body: makeOrganization(organization) }),
      'POST /api/contacts': () => ({ status: 201, body: makeContact(contact) }),
      'POST /api/deals': () => ({ status: 201, body: makeDeal(deal) }),
    });
    const app = runHook(() => ({
      organizations: useSaveOrganization(),
      contacts: useSaveContact(),
      deals: useSaveDeal(),
    }));
    await act(async () => {
      await app.current.organizations.mutateAsync({ id: null, values: organization });
      await app.current.contacts.mutateAsync({ id: null, values: contact });
      await app.current.deals.mutateAsync({ id: null, values: deal });
    });
    expect(requests).toMatchObject([
      { method: 'POST', path: '/api/organizations', body: organization },
      { method: 'POST', path: '/api/contacts', body: contact },
      { method: 'POST', path: '/api/deals', body: deal },
    ]);
  });
});

describe('the pickers and the dashboard', () => {
  it('finds the first 20 organizations by name', async () => {
    const requests = fakeApi({ 'GET /api/organizations': makePage([makeOrganization()]) });
    const found = runHook(() => useOrganizationSearch('north & co'));
    await waitFor(() => expect(found.current.data?.items).toHaveLength(1));
    expect(requests[0].query).toEqual({ search: 'north & co', page_size: '20', sort: 'name' });
  });

  it('finds contacts at one organization, and none until it is chosen', async () => {
    const requests = fakeApi({ 'GET /api/organizations/1/contacts': makePage([makeContact()]) });
    const app = runHook(() => ({ chosen: useContactSearch(1, 'dana'), none: useContactSearch(null, 'dana') }));
    await waitFor(() => expect(app.current.chosen.data?.items).toHaveLength(1));
    expect(app.current.none.data).toBeUndefined();
    expect(requests).toMatchObject([{ query: { search: 'dana', page_size: '50', sort: 'name' } }]);
  });

  it('loads the dashboard', async () => {
    fakeApi({ 'GET /api/dashboard': makeDashboard() });
    const dashboard = runHook(() => useDashboard());
    await waitFor(() => expect(dashboard.current.data).toEqual(makeDashboard()));
  });
});
