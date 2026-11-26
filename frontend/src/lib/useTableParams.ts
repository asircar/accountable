// Search, sort, page and status kept in the address (TAB-5), so a refresh or the
// Back button returns to the same view. A page with two tables gives each a prefix.

import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export type Direction = 'asc' | 'desc';

export interface TableParams {
  search: string;
  sort: string;
  dir: Direction;
  page: number;
  status: string | null;
}

export interface TableDefaults {
  sort: string;
  dir?: Direction;
}

export function readTableParams(params: URLSearchParams, defaults: TableDefaults, prefix = ''): TableParams {
  const page = Number(params.get(`${prefix}page`));
  const dir = params.get(`${prefix}dir`);
  return {
    search: params.get(`${prefix}q`) ?? '',
    sort: params.get(`${prefix}sort`) ?? defaults.sort,
    dir: dir === 'asc' || dir === 'desc' ? dir : (defaults.dir ?? 'asc'),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    status: params.get(`${prefix}status`),
  };
}

/** A copy of the address's parameters with changes. Anything that changes the rows shown goes back to page 1. */
export function writeTableParams(
  params: URLSearchParams,
  changes: Partial<TableParams>,
  defaults: TableDefaults,
  prefix = '',
): URLSearchParams {
  const next = new URLSearchParams(params);
  const set = (key: string, value: string | null | undefined, fallback?: string) => {
    if (value === null || value === undefined || value === '' || value === fallback) next.delete(prefix + key);
    else next.set(prefix + key, value);
  };
  if ('search' in changes) set('q', changes.search?.trim());
  if ('sort' in changes) set('sort', changes.sort, defaults.sort);
  if ('dir' in changes) set('dir', changes.dir, defaults.dir ?? 'asc');
  if ('status' in changes) set('status', changes.status);
  if ('page' in changes) set('page', changes.page && changes.page > 1 ? String(changes.page) : null);
  else if ('search' in changes || 'sort' in changes || 'dir' in changes || 'status' in changes) set('page', null);
  return next;
}

/** Clicking a heading sorts by it; clicking it again reverses the order (TAB-2). */
export function nextSort(current: TableParams, key: string): Pick<TableParams, 'sort' | 'dir'> {
  if (current.sort === key) return { sort: key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { sort: key, dir: 'asc' };
}

export function useTableParams(defaults: TableDefaults, prefix = '') {
  const [searchParams, setSearchParams] = useSearchParams();
  const params = useMemo(
    () => readTableParams(searchParams, defaults, prefix),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searchParams, defaults.sort, defaults.dir, prefix],
  );
  const update = useCallback(
    (changes: Partial<TableParams>, replace = false) => {
      setSearchParams((current) => writeTableParams(current, changes, defaults, prefix), { replace });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [setSearchParams, defaults.sort, defaults.dir, prefix],
  );
  return {
    params,
    setSearch: (search: string) => update({ search }, true),
    sortBy: (key: string) => update(nextSort(params, key)),
    setPage: (page: number) => update({ page }),
    setStatus: (status: string | null) => update({ status }),
  };
}

/** The query string the API takes for a table. */
export function apiQuery(params: TableParams, extra: Record<string, string | number | null | undefined> = {}): string {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  query.set('sort', params.sort);
  query.set('dir', params.dir);
  query.set('page', String(params.page));
  for (const [key, value] of Object.entries(extra)) {
    if (value !== null && value !== undefined && value !== '') query.set(key, String(value));
  }
  return query.toString();
}
