// The add, edit and delete dialogs a page needs, in one place, so every table and
// record page behaves the same way.

import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { errorMessage } from '../api/client';
import { useDeleteContact } from '../api/contacts';
import { useDeleteDeal } from '../api/deals';
import { useDeleteOrganization } from '../api/organizations';
import type { Contact, Deal, DealSaved, Organization } from '../api/types';
import type { Stage } from '../lib/stages';
import { ConfirmDelete, type DeleteTarget } from './ConfirmDelete';
import { ContactForm } from './ContactForm';
import { DealForm } from './DealForm';
import { OrganizationForm } from './OrganizationForm';
import type { Picked } from './OrganizationPicker';
import { RecordDialog } from './RecordDialog';
import { useToast } from './Toast';

type Editing =
  | { kind: 'organization'; record: Organization | null }
  | { kind: 'contact'; record: Contact | null; organization?: Picked | null }
  | { kind: 'deal'; record: Deal | null; stage?: Stage; organization?: Picked | null };

export function wonMessage(saved: Pick<DealSaved, 'name' | 'became_customer'>): string | null {
  return saved.became_customer ? `${saved.name} won. ${saved.became_customer.name} is now a customer.` : null;
}

/**
 * `leaveTo` is for a record's own page: where to go when that record is deleted.
 * The page is left first, so nothing on it asks for the deleted record again.
 */
export function useRecordEditors({ leaveTo }: { leaveTo?: (target: DeleteTarget) => string | null } = {}) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const toast = useToast();
  const deleteOrganization = useDeleteOrganization();
  const deleteContact = useDeleteContact();
  const deleteDeal = useDeleteDeal();
  const close = () => setEditing(null);

  // The same functions on every render, so a page can make its table's columns once.
  const openers = useMemo(
    () => ({
      addOrganization: () => setEditing({ kind: 'organization', record: null }),
      editOrganization: (record: Organization) => setEditing({ kind: 'organization', record }),
      addContact: (organization?: Picked | null) => setEditing({ kind: 'contact', record: null, organization }),
      editContact: (record: Contact) => setEditing({ kind: 'contact', record }),
      addDeal: (start: { stage?: Stage; organization?: Picked | null } = {}) =>
        setEditing({ kind: 'deal', record: null, ...start }),
      editDeal: (record: Deal) => setEditing({ kind: 'deal', record }),
      confirmDelete: (target: DeleteTarget) => setDeleting(target),
    }),
    [],
  );

  const saved = (name: string, isNew: boolean, extra: string | null = null) => {
    close();
    toast(extra ?? (isNew ? `Added ${name}.` : `Saved ${name}.`));
  };

  let dialog: ReactNode = null;
  if (editing?.kind === 'organization') {
    dialog = (
      <RecordDialog title={editing.record ? `Edit ${editing.record.name}` : 'Add organization'} isOpen onClose={close}>
        <OrganizationForm
          organization={editing.record}
          onCancel={close}
          onSaved={(o) => saved(o.name, !editing.record)}
        />
      </RecordDialog>
    );
  } else if (editing?.kind === 'contact') {
    dialog = (
      <RecordDialog title={editing.record ? `Edit ${editing.record.name}` : 'Add contact'} isOpen onClose={close}>
        <ContactForm
          contact={editing.record}
          organization={editing.organization}
          onCancel={close}
          onSaved={(c) => saved(c.name, !editing.record)}
        />
      </RecordDialog>
    );
  } else if (editing?.kind === 'deal') {
    dialog = (
      <RecordDialog title={editing.record ? `Edit ${editing.record.name}` : 'Add deal'} isOpen onClose={close}>
        <DealForm
          deal={editing.record}
          stage={editing.stage}
          organization={editing.organization}
          onCancel={close}
          onSaved={(d) => saved(d.name, !editing.record, wonMessage(d))}
        />
      </RecordDialog>
    );
  }

  const confirm = (
    <ConfirmDelete
      target={deleting}
      onClose={() => setDeleting(null)}
      onConfirm={async (target) => {
        const run = () => {
          if (target.kind === 'organization') return deleteOrganization.mutateAsync(target.id);
          if (target.kind === 'contact') return deleteContact.mutateAsync(target.id);
          return deleteDeal.mutateAsync(target.id);
        };
        const away = leaveTo?.(target);
        if (away) {
          setDeleting(null);
          // Without flushSync, React can still be showing the page when the delete is done.
          await navigate(away, { flushSync: true });
          run().then(
            () => toast(`Deleted ${target.name}.`),
            (error) => toast(`${target.name} couldn't be deleted. ${errorMessage(error)}`, 'error'),
          );
          return;
        }
        await run();
        toast(`Deleted ${target.name}.`);
      }}
    />
  );

  return {
    dialogs: (
      <>
        {dialog}
        {confirm}
      </>
    ),
    ...openers,
  };
}
