import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeContact, makeDeal, makePage } from './records';
import { columnHeadings, fakeApi, renderAt } from './render';

describe("a contact's page", () => {
  it('shows the contact and their deals, and goes back to the table once they are deleted', async () => {
    const requests = fakeApi({
      'GET /api/contacts/7': makeContact({ name: 'Dana Ortiz', phone: null }),
      'GET /api/contacts/7/deals': makePage([makeDeal({ name: 'Northgate renewal' })]),
      'DELETE /api/contacts/7': () => ({ status: 204 }),
    });
    const { router } = renderAt('/contacts/7');
    expect(await screen.findByRole('heading', { level: 1, name: 'Dana Ortiz' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Northgate renewal' })).toHaveAttribute('href', '/deals/9');
    expect(screen.getByText('Not set')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/^Delete Dana Ortiz\?/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Deleted Dana Ortiz.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/contacts');
    expect(requests).toContainEqual({ method: 'DELETE', path: '/api/contacts/7', query: {}, body: undefined });
  });

  it('shows how to reach them, and links to their organization (CONS-3)', async () => {
    fakeApi({ 'GET /api/contacts/7': makeContact() });
    renderAt('/contacts/7');
    expect(await screen.findByRole('link', { name: 'dana@northgate.example' })).toHaveAttribute(
      'href',
      'mailto:dana@northgate.example',
    );
    expect(screen.getByText('312-555-0142')).toBeInTheDocument();
    for (const link of within(screen.getByRole('main')).getAllByRole('link', { name: 'Northgate Logistics' })) {
      expect(link).toHaveAttribute('href', '/organizations/1');
    }
    expect(await screen.findByText("Dana Ortiz isn't the main contact for any deals.")).toBeInTheDocument();
  });

  it('says what is not known about them', async () => {
    fakeApi({
      'GET /api/contacts/7': makeContact({
        email: null,
        phone: null,
        job_title: null,
        organization_id: null,
        organization_name: null,
      }),
    });
    renderAt('/contacts/7');
    expect(await screen.findAllByText('No organization')).not.toHaveLength(0);
    expect(screen.getAllByText('Not set')).toHaveLength(3);
  });

  it('shows a change to them as soon as it is saved', async () => {
    let contact = makeContact();
    fakeApi({
      'GET /api/contacts/7': () => ({ status: 200, body: contact }),
      'PATCH /api/contacts/7': ({ body }) => {
        contact = { ...contact, ...(body as Partial<typeof contact>) };
        return { status: 200, body: contact };
      },
    });
    renderAt('/contacts/7');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Dana Ortiz' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    expect(name).toHaveFocus();
    await userEvent.clear(name);
    await userEvent.type(name, 'Dana Reyes');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved Dana Reyes.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Dana Reyes' })).toBeInTheDocument();
  });

  it('edits and deletes a deal from its row, and stays on the page', async () => {
    let deals = [makeDeal({ activity_count: 2 })];
    fakeApi({
      'GET /api/contacts/7': makeContact(),
      'GET /api/contacts/7/deals': () => ({ status: 200, body: makePage(deals) }),
      'GET /api/deals/9': makeDeal({ activity_count: 2 }),
      'DELETE /api/deals/9': () => {
        deals = [];
        return { status: 204 };
      },
    });
    const { router } = renderAt('/contacts/7');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Northgate renewal' }));
    const editor = await screen.findByRole('dialog', { name: 'Edit Northgate renewal' });
    expect(within(editor).getByRole('textbox', { name: 'Value' })).toHaveValue('48000');
    await userEvent.click(within(editor).getByRole('button', { name: 'Cancel' }));

    await userEvent.click(screen.getByRole('button', { name: 'Delete Northgate renewal' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(await within(confirm).findByText(/Its 2 activities/)).toBeInTheDocument();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deleted Northgate renewal.')).toBeInTheDocument();
    expect(await screen.findByText("Dana Ortiz isn't the main contact for any deals.")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/contacts/7');
  });

  it('shows only the main columns of their deals', async () => {
    fakeApi({ 'GET /api/contacts/7': makeContact(), 'GET /api/contacts/7/deals': makePage([makeDeal()]) });
    renderAt('/contacts/7');
    await screen.findByRole('link', { name: 'Northgate renewal' });
    expect(columnHeadings('Deals with Dana Ortiz as main contact')).toEqual([
      'Name',
      'Stage',
      'Value',
      'Close date',
      'Actions',
    ]);
  });

  it('opens a deal when its row is clicked', async () => {
    fakeApi({ 'GET /api/contacts/7': makeContact(), 'GET /api/contacts/7/deals': makePage([makeDeal()]) });
    const { router } = renderAt('/contacts/7');
    await userEvent.click(await screen.findByText('$48,000'));
    expect(router.state.location.pathname).toBe('/deals/9');
  });

  it("says when the contact doesn't exist", async () => {
    fakeApi({});
    renderAt('/contacts/7');
    expect(await screen.findByRole('heading', { name: "This contact doesn't exist" })).toBeInTheDocument();
  });
});
