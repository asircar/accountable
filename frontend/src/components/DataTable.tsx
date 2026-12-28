// The tables on every list and record page. Sorting, searching and paging happen
// on the server; TanStack Table lays out the columns and cells.

import { tableFeatures, useTable, type ColumnDef, type RowData } from '@tanstack/react-table';
import type { MouseEvent, ReactNode } from 'react';
import { Icon } from './Icon';

export interface ColumnInfo {
  /** The API's sort key for this column. Columns without one can't be sorted. */
  sortKey?: string;
  numeric?: boolean;
}

export const tableSetup = tableFeatures({ columnMeta: {} as ColumnInfo });
export type Column<T extends RowData> = ColumnDef<typeof tableSetup, T>;

export function DataTable<T extends RowData & { id: number }>({
  caption,
  columns,
  rows,
  sort,
  dir,
  onSort,
  onOpen,
  empty,
  loading = false,
  compact = false,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  sort: string;
  dir: 'asc' | 'desc';
  onSort: (key: string) => void;
  onOpen: (row: T) => void;
  empty: string;
  loading?: boolean;
  compact?: boolean;
}) {
  const table = useTable({ features: tableSetup, columns, data: rows, getRowId: (row: T) => String(row.id) });

  const openRow = (row: T) => (event: MouseEvent<HTMLTableRowElement>) => {
    // Buttons and links in the row do their own thing.
    if ((event.target as HTMLElement).closest('a, button, input, [role="button"]')) return;
    if (window.getSelection()?.toString()) return;
    onOpen(row);
  };

  return (
    <div className={compact ? 'table-wrap compact' : 'table-wrap'}>
      <table className="data-table" aria-busy={loading || undefined}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const sortKey = meta?.sortKey;
                const active = sortKey !== undefined && sortKey === sort;
                const ariaSort = active ? (dir === 'asc' ? 'ascending' : 'descending') : sortKey ? 'none' : undefined;
                const content = header.isPlaceholder ? null : <table.FlexRender header={header} />;
                return (
                  <th key={header.id} scope="col" aria-sort={ariaSort} className={meta?.numeric ? 'num' : undefined}>
                    {sortKey ? (
                      <button type="button" onClick={() => onSort(sortKey)}>
                        {content}
                        <Icon name={active ? (dir === 'asc' ? 'up' : 'down') : 'sort'} size={13} />
                        <span className="visually-hidden">
                          {active
                            ? dir === 'asc'
                              ? ', sorted A to Z or low to high'
                              : ', sorted Z to A or high to low'
                            : ', sort'}
                        </span>
                      </button>
                    ) : (
                      content
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.length === 0 && !loading ? (
            <tr>
              <td colSpan={columns.length} className="table-empty">
                {empty}
              </td>
            </tr>
          ) : (
            table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="clickable" onClick={openRow(row.original)}>
                {row.getAllCells().map((cell) => (
                  <td key={cell.id} className={cell.column.columnDef.meta?.numeric ? 'num' : undefined}>
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/** The Edit and Delete buttons at the end of each row (TAB-4). */
export function RowActions({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}): ReactNode {
  return (
    <div className="row-actions">
      <button type="button" className="icon-btn" aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}>
        <Icon name="edit" size={16} />
      </button>
      <button type="button" className="icon-btn" aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}>
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}
