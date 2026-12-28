import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../src/api/client';
import {
  activityQuestion,
  ConfirmDelete,
  contactQuestion,
  dealQuestion,
  organizationQuestion,
  type DeleteTarget,
} from '../src/components/ConfirmDelete';
import { makeOrganization } from './records';
import { fakeApi, renderWithApp } from './render';

describe('the delete question (DEL-1)', () => {
  it("says what happens to an organization's contacts and deals, with counts", () => {
    expect(organizationQuestion({ name: 'Northgate Logistics', contact_count: 4, deal_count: 3 })).toBe(
      "Delete Northgate Logistics? Its 4 contacts will have no organization, and its 3 deals will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 1, deal_count: 1 })).toBe(
      "Delete Acme? Its 1 contact will have no organization, and its 1 deal will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 0, deal_count: 2 })).toBe(
      "Delete Acme? Its 2 deals will show No organization. This can't be undone.",
    );
    expect(organizationQuestion({ name: 'Acme', contact_count: 0, deal_count: 0 })).toBe(
      "Delete Acme? It has no contacts or deals. This can't be undone.",
    );
  });

  it("says a contact's activities go and their deals lose their main contact", () => {
    expect(contactQuestion({ name: 'Dana Ortiz', activity_count: 5, deal_count: 2 })).toBe(
      "Delete Dana Ortiz? The 5 activities logged on them will be deleted, and the 2 deals they're the main contact for will have no main contact. This can't be undone.",
    );
    expect(contactQuestion({ name: 'Dana Ortiz', activity_count: 1, deal_count: 1 })).toBe(
      "Delete Dana Ortiz? The 1 activity logged on them will be deleted, and the deal they're the main contact for will have no main contact. This can't be undone.",
    );
    expect(contactQuestion({ name: 'Lee', activity_count: 0, deal_count: 0 })).toBe(
      "Delete Lee? They have no activities or deals. This can't be undone.",
    );
  });

  it("says a deal's activities and stage changes go with it", () => {
    expect(dealQuestion({ name: 'Northgate renewal', activity_count: 6 })).toBe(
      "Delete Northgate renewal? Its 6 activities, including its stage changes, will be deleted too. This can't be undone.",
    );
    expect(dealQuestion({ name: 'Small', activity_count: 0 })).toBe(
      "Delete Small? It has no activities. This can't be undone.",
    );
  });

  it('asks before deleting an activity', () => {
    expect(activityQuestion('call')).toBe("Delete this call? This can't be undone.");
  });
});

const NORTHGATE = { kind: 'organization', id: 1, name: 'Northgate Logistics' } as const;

function showConfirm(target: DeleteTarget, onConfirm: (target: DeleteTarget) => Promise<unknown> = async () => {}) {
  const onClose = vi.fn();
  renderWithApp(<ConfirmDelete target={target} onClose={onClose} onConfirm={onConfirm} />);
  return onClose;
}

function deleteButton() {
  return screen.getByRole('button', { name: 'Delete' });
}

describe('the delete dialog', () => {
  it("can't delete until it has said what will happen", async () => {
    let answer: (reply: { status: number; body: unknown }) => void = () => {};
    fakeApi({ 'GET /api/organizations/1': () => new Promise((resolve) => (answer = resolve)) });
    showConfirm(NORTHGATE);
    expect(screen.getByRole('alertdialog', { name: 'Delete Northgate Logistics' })).toHaveTextContent(
      'Checking what this will change…',
    );
    expect(deleteButton()).toBeDisabled();
    answer({ status: 200, body: makeOrganization({ contact_count: 4, deal_count: 3 }) });
    expect(await screen.findByText(/^Delete Northgate Logistics\? Its 4 contacts will have/)).toBeInTheDocument();
    expect(deleteButton()).toBeEnabled();
  });

  it("says why, and still can't delete, when that can't be found out", async () => {
    fakeApi({ 'GET /api/organizations/1': () => ({ status: 404, body: { detail: 'It was already deleted.' } }) });
    showConfirm(NORTHGATE);
    expect(await screen.findByText('It was already deleted.')).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();
  });

  it('starts on Cancel, which closes it and deletes nothing', async () => {
    fakeApi({});
    const onConfirm = vi.fn();
    const onClose = showConfirm({ kind: 'activity', id: 1, name: 'note' }, onConfirm);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onClose).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('asks about an activity without looking anything up, and closes once it is deleted', async () => {
    const requests = fakeApi({});
    const onConfirm = vi.fn(async () => {});
    const target = { kind: 'activity', id: 1, name: 'note' } as const;
    const onClose = showConfirm(target, onConfirm);
    expect(screen.getByRole('alertdialog', { name: 'Delete this note' })).toHaveTextContent(
      "Delete this note? This can't be undone.",
    );
    await userEvent.click(deleteButton());
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(target);
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(requests).toEqual([]);
  });

  it('stays open and says why when the delete fails, so it can be tried again', async () => {
    fakeApi({});
    const onConfirm = vi.fn().mockRejectedValueOnce(new ApiError(500, 'The database is locked.'));
    const onClose = showConfirm({ kind: 'activity', id: 1, name: 'note' }, onConfirm);
    await userEvent.click(deleteButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is locked.');
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(deleteButton());
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});
