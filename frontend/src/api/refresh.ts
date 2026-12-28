// Which cached data each kind of change makes out of date. TanStack Query fetches
// the parts on screen again straight away and the rest when they're next shown.

import type { QueryClient, QueryKey } from '@tanstack/react-query';

type Resource = 'organizations' | 'contacts' | 'deals' | 'pipeline' | 'timeline' | 'dashboard';
type DeletableKind = 'organization' | 'contact' | 'deal';
type Change = DeletableKind | 'activity';

const AFFECTS: Record<Change, Resource[]> = {
  organization: ['organizations', 'contacts', 'deals', 'pipeline', 'dashboard'],
  contact: ['contacts', 'organizations', 'deals', 'pipeline', 'timeline', 'dashboard'],
  deal: ['deals', 'organizations', 'contacts', 'pipeline', 'timeline', 'dashboard'],
  activity: ['timeline', 'dashboard', 'contacts', 'deals'],
};

export function refreshAfter(queryClient: QueryClient, change: Change) {
  return Promise.all(AFFECTS[change].map((resource) => queryClient.invalidateQueries({ queryKey: [resource] })));
}

/** How the keys of one record's own data start: its details, timeline and tables. */
const OWN_KEYS: Record<DeletableKind, (id: number) => QueryKey[]> = {
  organization: (id) => [
    ['organizations', id],
    ['contacts', 'of-organization', id],
    ['deals', 'of-organization', id],
  ],
  contact: (id) => [
    ['contacts', id],
    ['timeline', 'contact', id],
    ['deals', 'of-contact', id],
  ],
  deal: (id) => [
    ['deals', id],
    ['timeline', 'deal', id],
  ],
};

function belongsTo(kind: DeletableKind, id: number, key: QueryKey): boolean {
  return OWN_KEYS[kind](id).some((start) => start.every((part, i) => key[i] === part));
}

/**
 * After a delete: the deleted record's own data is dropped, so nothing asks the
 * server for it again, and everything else it affected is refreshed.
 */
export function refreshAfterDelete(queryClient: QueryClient, kind: DeletableKind, id: number) {
  const own = (key: QueryKey) => belongsTo(kind, id, key);
  queryClient.removeQueries({ predicate: (query) => own(query.queryKey) });
  return Promise.all(
    AFFECTS[kind].map((resource) =>
      queryClient.invalidateQueries({ queryKey: [resource], predicate: (query) => !own(query.queryKey) }),
    ),
  );
}
