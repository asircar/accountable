import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useDeals } from '../api/deals';
import { dealColumns } from '../components/columns';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { TablePanel } from '../components/TablePanel';
import { useTableParams } from '../lib/useTableParams';

const DEFAULTS = { sort: 'stage' };

export function DealsPage() {
  const table = useTableParams(DEFAULTS);
  const query = useDeals(table.params);
  const navigate = useNavigate();
  const editors = useRecordEditors();
  const columns = useMemo(
    () =>
      dealColumns({
        onEdit: editors.editDeal,
        onDelete: (d) => editors.confirmDelete({ kind: 'deal', id: d.id, name: d.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <>
      <PageHead
        title="Deals"
        sub="Every deal, open and closed"
        actions={
          <button type="button" className="btn primary" onClick={() => editors.addDeal()}>
            <Icon name="plus" size={16} />
            Add deal
          </button>
        }
      />
      <TablePanel
        title="Deals"
        noun="deals"
        params={table.params}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        columns={columns}
        onSearch={table.setSearch}
        onSort={table.sortBy}
        onPage={table.setPage}
        onOpen={(d) => navigate(`/deals/${d.id}`)}
        emptyText="No deals yet. Add the first one."
      />
      {editors.dialogs}
    </>
  );
}
