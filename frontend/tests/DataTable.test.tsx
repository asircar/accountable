import { createColumnHelper } from '@tanstack/react-table';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, tableSetup } from '../src/components/DataTable';
import { renderWithApp } from './render';

interface Row {
  id: number;
  name: string;
  city: string;
}
const helper = createColumnHelper<typeof tableSetup, Row>();
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    meta: { sortKey: 'name' },
    cell: (info) => <Link to={`/rows/${info.row.original.id}`}>{info.getValue()}</Link>,
  }),
  helper.accessor('city', { header: 'City' }),
]);
const rows = [
  { id: 1, name: 'Acme', city: 'Denver' },
  { id: 2, name: 'Brightwave', city: 'Austin' },
];

function table(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  return (
    <DataTable<Row>
      caption="Companies"
      columns={columns}
      rows={rows}
      sort="name"
      dir="asc"
      onSort={() => {}}
      onOpen={() => {}}
      empty="No companies yet."
      {...props}
    />
  );
}

describe('DataTable', () => {
  it('makes sortable headings buttons that say how they are sorted (TAB-2)', async () => {
    const onSort = vi.fn();
    renderWithApp(table({ onSort, dir: 'desc' }));
    const heading = screen.getByRole('columnheader', { name: /Name/ });
    expect(heading).toHaveAttribute('aria-sort', 'descending');
    await userEvent.click(within(heading).getByRole('button'));
    expect(onSort).toHaveBeenCalledWith('name');
    const city = screen.getByRole('columnheader', { name: 'City' });
    expect(city).not.toHaveAttribute('aria-sort');
    expect(within(city).queryByRole('button')).toBeNull();
  });

  it('says so in plain words when there are no rows (TAB-6)', () => {
    renderWithApp(table({ rows: [], empty: 'No companies match "zzz".' }));
    expect(screen.getByText('No companies match "zzz".')).toBeInTheDocument();
  });

  it('opens a row when it is clicked, and its name is a link Enter opens (TAB-4)', async () => {
    const onOpen = vi.fn();
    renderWithApp(table({ onOpen }));
    await userEvent.click(screen.getByText('Austin'));
    expect(onOpen).toHaveBeenCalledWith(rows[1]);
    const link = screen.getByRole('link', { name: 'Acme' });
    expect(link).toHaveAttribute('href', '/rows/1');
    onOpen.mockClear();
    await userEvent.click(link);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("doesn't open a row when the click was to select its text", () => {
    const onOpen = vi.fn();
    renderWithApp(table({ onOpen }));
    const city = screen.getByText('Austin');
    window.getSelection()?.selectAllChildren(city);
    fireEvent.click(city);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('has a caption for screen readers', () => {
    renderWithApp(table());
    expect(screen.getByRole('table', { name: 'Companies' })).toBeInTheDocument();
  });
});
