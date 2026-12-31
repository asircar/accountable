import { QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { refreshAfter, refreshAfterDelete } from '../src/api/refresh';

/** What the app holds after looking around: lists, two of each record, and what's shown on their pages. */
const HELD: QueryKey[] = [
  ['organizations', 'list', { page: 1 }],
  ['organizations', 1],
  ['organizations', 2],
  ['contacts', 'list', { page: 1 }],
  ['contacts', 1],
  ['contacts', 2],
  ['contacts', 'of-organization', 1, { page: 1 }],
  ['contacts', 'of-organization', 2, { page: 1 }],
  ['deals', 'list', { page: 1 }],
  ['deals', 1],
  ['deals', 2],
  ['deals', 'of-organization', 1, { page: 1 }],
  ['deals', 'of-contact', 1, { page: 1 }],
  ['deals', 'of-contact', 2, { page: 1 }],
  ['timeline', 'contact', 1],
  ['timeline', 'deal', 1],
  ['timeline', 'deal', 2],
  ['pipeline'],
  ['dashboard'],
];

function appData() {
  const queryClient = new QueryClient();
  for (const key of HELD) queryClient.setQueryData(key, {});
  const held = () => queryClient.getQueryCache().getAll();
  return {
    queryClient,
    dropped: () => HELD.filter((key) => !queryClient.getQueryCache().find({ queryKey: key })),
    upToDate: () =>
      held()
        .filter((query) => !query.state.isInvalidated)
        .map((query) => query.queryKey),
  };
}

describe('after a delete', () => {
  it("drops an organization's own data and refreshes everything else it affected", async () => {
    const { queryClient, dropped, upToDate } = appData();
    await refreshAfterDelete(queryClient, 'organization', 1);
    expect(dropped()).toEqual([
      ['organizations', 1],
      ['contacts', 'of-organization', 1, { page: 1 }],
      ['deals', 'of-organization', 1, { page: 1 }],
    ]);
    expect(upToDate()).toEqual([
      ['timeline', 'contact', 1],
      ['timeline', 'deal', 1],
      ['timeline', 'deal', 2],
    ]);
  });

  it("drops a contact's own data and refreshes everything else", async () => {
    const { queryClient, dropped, upToDate } = appData();
    await refreshAfterDelete(queryClient, 'contact', 1);
    expect(dropped()).toEqual([
      ['contacts', 1],
      ['deals', 'of-contact', 1, { page: 1 }],
      ['timeline', 'contact', 1],
    ]);
    expect(upToDate()).toEqual([]);
  });

  it("drops a deal's own data and refreshes everything else", async () => {
    const { queryClient, dropped, upToDate } = appData();
    await refreshAfterDelete(queryClient, 'deal', 1);
    expect(dropped()).toEqual([
      ['deals', 1],
      ['timeline', 'deal', 1],
    ]);
    expect(upToDate()).toEqual([]);
  });

  it('asks again for a list that was already on its way, which may still have the deleted record', async () => {
    const queryClient = new QueryClient();
    const askForDeals = vi.fn().mockResolvedValueOnce(['Deleted deal', 'Other deal']).mockResolvedValue(['Other deal']);
    const list = new QueryObserver(queryClient, { queryKey: ['deals', 'list'], queryFn: askForDeals });
    const leave = list.subscribe(() => {});
    await refreshAfterDelete(queryClient, 'deal', 1);
    expect(list.getCurrentResult().data).toEqual(['Other deal']);
    leave();
  });
});

describe('after any other change', () => {
  it('refreshes what an activity shows in, and keeps the rest', async () => {
    const { queryClient, dropped, upToDate } = appData();
    await refreshAfter(queryClient, 'activity');
    expect(dropped()).toEqual([]);
    expect(upToDate()).toEqual([
      ['organizations', 'list', { page: 1 }],
      ['organizations', 1],
      ['organizations', 2],
      ['pipeline'],
    ]);
  });
});
