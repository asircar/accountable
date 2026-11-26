// Which cached data each kind of change makes out of date. TanStack Query fetches
// the parts on screen again straight away and the rest when they're next shown.

import type { QueryClient, QueryKey } from '@tanstack/react-query';

type Resource = 'organizations' | 'contacts' | 'deals' | 'pipeline' | 'timeline' | 'dashboard';
type Change = 'organization' | 'contact' | 'deal' | 'activity';

const AFFECTS: Record<Change, Resource[]> = {
  organization: ['organizations', 'contacts', 'deals', 'pipeline', 'dashboard'],
  contact: ['contacts', 'organizations', 'deals', 'pipeline', 'timeline', 'dashboard'],
  deal: ['deals', 'organizations', 'contacts', 'pipeline', 'timeline', 'dashboard'],
  activity: ['timeline', 'dashboard', 'contacts', 'deals'],
};

export function refreshAfter(queryClient: QueryClient, change: Change) {
  return Promise.all(AFFECTS[change].map((resource) => queryClient.invalidateQueries({ queryKey: [resource] })));
}

/** The cached data that belongs to one record: its own details, timeline and tables. */
export function belongsTo(kind: 'organization' | 'contact' | 'deal', id: number, key: QueryKey): boolean {
  const [resource, a, b] = key as unknown[];
  if (kind === 'organization') {
    return (resource === 'organizations' && a === id) || ((resource === 'contacts' || resource === 'deals') && a === 'of-organization' && b === id);
  }
  if (kind === 'contact') {
    return (resource === 'contacts' && a === id) || (resource === 'timeline' && a === 'contact' && b === id) || (resource === 'deals' && a === 'of-contact' && b === id);
  }
  return (resource === 'deals' && a === id) || (resource === 'timeline' && a === 'deal' && b === id);
}

/**
 * After a delete: the deleted record's own data is dropped, so nothing asks the
 * server for it again, and everything else it affected is refreshed.
 */
export function refreshAfterDelete(queryClient: QueryClient, kind: 'organization' | 'contact' | 'deal', id: number) {
  const own = (key: QueryKey) => belongsTo(kind, id, key);
  queryClient.removeQueries({ predicate: (query) => own(query.queryKey) });
  return Promise.all(
    AFFECTS[kind].map((resource) =>
      queryClient.invalidateQueries({ queryKey: [resource], predicate: (query) => !own(query.queryKey) }),
    ),
  );
}
