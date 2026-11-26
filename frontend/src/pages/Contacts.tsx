import { useMemo } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { useNavigate } from 'react-router';
import { useContacts } from '../api/contacts';
import { contactColumns } from '../components/columns';
import { Icon } from '../components/Icon';
import { PageHead } from '../components/PageHead';
import { useRecordEditors } from '../components/RecordEditors';
import { TablePanel } from '../components/TablePanel';
import { STATUSES, statusName, type Status } from '../lib/stages';
import { useTableParams } from '../lib/useTableParams';

const DEFAULTS = { sort: 'name' };

export function ContactsPage() {
  const table = useTableParams(DEFAULTS);
  const status = STATUSES.some((s) => s.key === table.params.status) ? (table.params.status as Status) : null;
  const params = { ...table.params, status };
  const query = useContacts(params);
  const navigate = useNavigate();
  const editors = useRecordEditors();
  const columns = useMemo(
    () =>
      contactColumns({
        onEdit: editors.editContact,
        onDelete: (c) => editors.confirmDelete({ kind: 'contact', id: c.id, name: c.name }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const noun = status ? `${statusName(status).toLowerCase()}s` : 'contacts';
  return (
    <>
      <PageHead
        title="Contacts"
        sub="The people we deal with: leads, qualified contacts and customers"
        actions={
          <button type="button" className="btn primary" onClick={() => editors.addContact()}>
            <Icon name="plus" size={16} />
            Add contact
          </button>
        }
      />
      <TablePanel
        title="Contacts"
        noun={noun}
        params={params}
        data={query.data}
        isLoading={query.isLoading}
        isError={query.isError}
        columns={columns}
        onSearch={table.setSearch}
        onSort={table.sortBy}
        onPage={table.setPage}
        onOpen={(c) => navigate(`/contacts/${c.id}`)}
        emptyText={status ? `No ${noun} yet.` : 'No contacts yet. Add the first one.'}
        tools={
          <RadioGroup
            className="segmented"
            aria-label="Status"
            orientation="horizontal"
            value={status ?? 'all'}
            onChange={(value) => table.setStatus(value === 'all' ? null : value)}
          >
            <Radio value="all">All</Radio>
            {STATUSES.map((s) => (
              <Radio key={s.key} value={s.key}>
                {s.name}
              </Radio>
            ))}
          </RadioGroup>
        }
      />
      {editors.dialogs}
    </>
  );
}
