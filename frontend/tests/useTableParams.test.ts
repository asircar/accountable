import { describe, expect, it } from 'vitest';
import { apiQuery, nextSort, readTableParams, writeTableParams } from '../src/lib/useTableParams';

const defaults = { sort: 'name' };

describe('table settings in the address (TAB-5)', () => {
  it('reads search, sort, direction, page and status', () => {
    const params = readTableParams(new URLSearchParams('q=north&sort=industry&dir=desc&page=3&status=lead'), defaults);
    expect(params).toEqual({ search: 'north', sort: 'industry', dir: 'desc', page: 3, status: 'lead' });
  });

  it('falls back to the defaults for anything missing or wrong', () => {
    expect(readTableParams(new URLSearchParams('page=-2&dir=sideways'), defaults)).toEqual({
      search: '',
      sort: 'name',
      dir: 'asc',
      page: 1,
      status: null,
    });
  });

  it('keeps the address short by leaving out defaults', () => {
    const next = writeTableParams(new URLSearchParams(), { search: '', sort: 'name', dir: 'asc', page: 1 }, defaults);
    expect(next.toString()).toBe('');
  });

  it('goes back to page 1 when a new search, sort or filter changes the rows', () => {
    const start = new URLSearchParams('q=a&page=4');
    expect(writeTableParams(start, { search: 'ab' }, defaults).toString()).toBe('q=ab');
    expect(writeTableParams(start, { sort: 'industry', dir: 'asc' }, defaults).get('page')).toBeNull();
    expect(writeTableParams(start, { status: 'customer' }, defaults).get('page')).toBeNull();
    expect(writeTableParams(start, { page: 5 }, defaults).get('page')).toBe('5');
  });

  it('gives two tables on one page their own settings', () => {
    let address = writeTableParams(new URLSearchParams(), { search: 'dana' }, defaults, 'c_');
    address = writeTableParams(address, { page: 2 }, defaults, 'd_');
    expect(readTableParams(address, defaults, 'c_').search).toBe('dana');
    expect(readTableParams(address, defaults, 'd_').page).toBe(2);
    expect(readTableParams(address, defaults, 'd_').search).toBe('');
  });

  it('reverses the order when the same heading is clicked again (TAB-2)', () => {
    const current = readTableParams(new URLSearchParams('sort=name'), defaults);
    expect(nextSort(current, 'name')).toEqual({ sort: 'name', dir: 'desc' });
    expect(nextSort({ ...current, dir: 'desc' }, 'name')).toEqual({ sort: 'name', dir: 'asc' });
    expect(nextSort(current, 'industry')).toEqual({ sort: 'industry', dir: 'asc' });
  });

  it('builds the API query', () => {
    const params = readTableParams(new URLSearchParams('q=north&page=2'), defaults);
    expect(apiQuery(params, { status: 'lead', organization_id: null })).toBe(
      'search=north&sort=name&dir=asc&page=2&status=lead',
    );
  });
});
