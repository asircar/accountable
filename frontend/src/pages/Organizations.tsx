import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { useOrganizations } from '../api/organizations';
import { organizationColumns } from '../components/columns';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { TablePanel } from '../components/TablePanel';
import { useTableParams } from '../lib/useTableParams';

const DEFAULTS = { sort: 'name' };

export function OrganizationsPage() {
  const table = useTableParams(DEFAULTS);
  const query = useOrganizations(table.params);
  const navigate = useNavigate();
  const editors = useRecordEditors();
  const columns = useMemo(
    () =>
      organizationColumns({
        onEdit: editors.editOrganization,
        onDelete: (o) => editors.confirmDelete({ kind: 'organization', id: o.id, name: o.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <>
      <PageHead
        title="Organizations"
        sub="The companies we do business with"
        actions={
          <button type="button" className="btn primary" onClick={editors.addOrganization}>
            <Icon name="plus" size={16} />
            Add organization
          </button>
        }
      />
      <TablePanel
        title="Organizations"
        noun="organizations"
        params={table.params}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        columns={columns}
        onSearch={table.setSearch}
        onSort={table.sortBy}
        onPage={table.setPage}
        onOpen={(o) => navigate(`/organizations/${o.id}`)}
        emptyText="No organizations yet. Add the first one."
      />
      {editors.dialogs}
    </>
  );
}
