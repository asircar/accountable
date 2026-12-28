// Every delete asks first, says what will happen to the linked records, with
// counts, and that it can't be undone (DEL-1).

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, errorMessage } from '../api/client';
import type { ContactDetail, DealDetail, OrganizationDetail } from '../api/types';
import { plural } from '../lib/format';
import { RecordDialog } from './RecordDialog';

export type DeleteTarget =
  | { kind: 'organization'; id: number; name: string }
  | { kind: 'contact'; id: number; name: string }
  | { kind: 'deal'; id: number; name: string }
  | { kind: 'activity'; id: number; name: string };

const UNDONE = "This can't be undone.";

export function organizationQuestion(org: Pick<OrganizationDetail, 'name' | 'contact_count' | 'deal_count'>): string {
  const parts: string[] = [];
  if (org.contact_count > 0) parts.push(`its ${plural(org.contact_count, 'contact')} will have no organization`);
  if (org.deal_count > 0) parts.push(`its ${plural(org.deal_count, 'deal')} will show No organization`);
  if (parts.length === 0) return `Delete ${org.name}? It has no contacts or deals. ${UNDONE}`;
  const sentence = parts.join(', and ');
  return `Delete ${org.name}? ${sentence[0].toUpperCase()}${sentence.slice(1)}. ${UNDONE}`;
}

export function contactQuestion(contact: Pick<ContactDetail, 'name' | 'activity_count' | 'deal_count'>): string {
  const parts: string[] = [];
  if (contact.activity_count > 0)
    parts.push(`the ${plural(contact.activity_count, 'activity', 'activities')} logged on them will be deleted`);
  if (contact.deal_count > 0) {
    parts.push(
      contact.deal_count === 1
        ? "the deal they're the main contact for will have no main contact"
        : `the ${plural(contact.deal_count, 'deal')} they're the main contact for will have no main contact`,
    );
  }
  if (parts.length === 0) return `Delete ${contact.name}? They have no activities or deals. ${UNDONE}`;
  const sentence = parts.join(', and ');
  return `Delete ${contact.name}? ${sentence[0].toUpperCase()}${sentence.slice(1)}. ${UNDONE}`;
}

export function dealQuestion(deal: Pick<DealDetail, 'name' | 'activity_count'>): string {
  if (deal.activity_count === 0) return `Delete ${deal.name}? It has no activities. ${UNDONE}`;
  return `Delete ${deal.name}? Its ${plural(deal.activity_count, 'activity', 'activities')}, including its stage changes, will be deleted too. ${UNDONE}`;
}

export function activityQuestion(kind: string): string {
  return `Delete this ${kind}? ${UNDONE}`;
}

function useDeleteDetails(target: DeleteTarget | null) {
  return useQuery({
    queryKey: [target ? `${target.kind}s` : 'none', target?.id, 'delete-question'],
    queryFn: ({ signal }) =>
      api<OrganizationDetail | ContactDetail | DealDetail>(`/${target!.kind}s/${target!.id}`, { signal }),
    enabled: target !== null && target.kind !== 'activity',
    staleTime: 0,
    gcTime: 0,
  });
}

export function ConfirmDelete({
  target,
  onClose,
  onConfirm,
}: {
  target: DeleteTarget | null;
  onClose: () => void;
  onConfirm: (target: DeleteTarget) => Promise<unknown>;
}) {
  const details = useDeleteDetails(target);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  let question: string | null = null;
  if (target?.kind === 'activity') question = activityQuestion(target.name);
  else if (target && details.data) {
    if (target.kind === 'organization') question = organizationQuestion(details.data as OrganizationDetail);
    if (target.kind === 'contact') question = contactQuestion(details.data as ContactDetail);
    if (target.kind === 'deal') question = dealQuestion(details.data as DealDetail);
  }

  const close = () => {
    setError(null);
    onClose();
  };

  return (
    <RecordDialog
      title={target ? `Delete ${target.kind === 'activity' ? `this ${target.name}` : target.name}` : 'Delete'}
      isOpen={target !== null}
      onClose={close}
      role="alertdialog"
    >
      <p className="dialog-text">
        {question ?? (details.isError ? errorMessage(details.error) : 'Checking what this will change…')}
      </p>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="dialog-actions">
        {/* eslint-disable-next-line jsx-a11y/no-autofocus -- focus moves into the dialog as it opens */}
        <button type="button" className="btn quiet" onClick={close} autoFocus>
          Cancel
        </button>
        <button
          type="button"
          className="btn danger"
          disabled={question === null || busy}
          onClick={async () => {
            if (!target) return;
            setBusy(true);
            setError(null);
            try {
              await onConfirm(target);
              close();
            } catch (e) {
              setError(errorMessage(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          Delete
        </button>
      </div>
    </RecordDialog>
  );
}
