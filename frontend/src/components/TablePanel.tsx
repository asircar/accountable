// One panel with a search box, the table and paging under it (spec 2.8).

import type { ReactNode } from 'react';
import type { Page } from '../api/types';
import type { TableParams } from '../lib/useTableParams';
import { DataTable, type Column } from './DataTable';
import { Pager } from './Pager';
import { SearchBox } from './SearchBox';
import type { RowData } from '@tanstack/react-table';

export function TablePanel<T extends RowData & { id: number }>({
  title,
  noun,
  params,
  data,
  isLoading,
  isError,
  columns,
  onSearch,
  onSort,
  onPage,
  onOpen,
  tools,
  heading,
  emptyText,
  compact = false,
}: {
  title: string;
  noun: string;
  params: TableParams;
  data: Page<T> | undefined;
  isLoading: boolean;
  isError: boolean;
  columns: Column<T>[];
  onSearch: (value: string) => void;
  onSort: (key: string) => void;
  onPage: (page: number) => void;
  onOpen: (row: T) => void;
  tools?: ReactNode;
  heading?: ReactNode;
  emptyText?: string;
  compact?: boolean;
}) {
  const empty = params.search ? `No ${noun} match "${params.search}".` : (emptyText ?? `No ${noun} yet.`);
  return (
    <section className="panel" aria-label={title}>
      {heading}
      <div className="table-tools">
        <SearchBox value={params.search} onSearch={onSearch} label={`Search ${noun}`} />
        {tools}
      </div>
      {isError ? (
        <p className="form-error" role="alert">
          The {noun} couldn't be loaded. Check that npm run dev is still running, then refresh the page.
        </p>
      ) : (
        <>
          <DataTable
            caption={title}
            columns={columns}
            rows={data?.items ?? []}
            sort={params.sort}
            dir={params.dir}
            onSort={onSort}
            onOpen={onOpen}
            empty={empty}
            loading={isLoading}
            compact={compact}
          />
          {isLoading && !data ? <p className="loading-line">Loading {noun}…</p> : null}
          <Pager
            page={params.page}
            pageSize={data?.page_size ?? 25}
            total={data?.total ?? 0}
            onPage={onPage}
            label={title}
          />
        </>
      )}
    </section>
  );
}
