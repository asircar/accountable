import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeContact, makeDeal, makeOrganization, makePage } from './records';
import { columnHeadings, fakeApi, renderAt } from './render';

const NORTHGATE = {
  'GET /api/organizations/1': makeOrganization(),
  'GET /api/organizations/1/contacts': makePage([makeContact()]),
  'GET /api/organizations/1/deals': makePage([makeDeal()]),
};

async function openDialog(name: string) {
  await userEvent.click(await screen.findByRole('button', { name }));
  return within(await screen.findByRole('dialog', { name }));
}

describe("an organization's page (ORGS-2)", () => {
  it('shows its details and figures', async () => {
    fakeApi({
      'GET /api/organizations/1': makeOrganization({
        website: 'https://northgate.example/',
        notes: 'Renews in May.',
        contact_count: 4,
        open_deal_count: 1,
        won_deal_count: 2,
        won_revenue_cents: 7_550_000,
      }),
    });
    renderAt('/organizations/1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Northgate Logistics' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'northgate.example' })).toHaveAttribute(
      'href',
      'https://northgate.example/',
    );
    expect(screen.getByText('Renews in May.')).toBeInTheDocument();
    expect(screen.getByText('$48,000')).toBeInTheDocument();
    expect(screen.getByText('1 open deal')).toBeInTheDocument();
    expect(screen.getByText('$75,500')).toBeInTheDocument();
    expect(screen.getByText('2 deals')).toBeInTheDocument();
    expect(await screen.findByText('No contacts at Northgate Logistics yet.')).toBeInTheDocument();
    expect(screen.getByText('No deals with Northgate Logistics yet.')).toBeInTheDocument();
  });

  it('says what is not known about it', async () => {
    fakeApi({ 'GET /api/organizations/1': makeOrganization({ website: null, industry: null, notes: null }) });
    renderAt('/organizations/1');
    expect(await screen.findByText('No industry')).toBeInTheDocument();
    expect(screen.getAllByText('Not set')).toHaveLength(2);
    expect(screen.getByText('No notes')).toBeInTheDocument();
  });

  it("says when the organization doesn't exist", async () => {
    fakeApi({});
    renderAt('/organizations/1');
    expect(await screen.findByRole('heading', { name: "This organization doesn't exist" })).toBeInTheDocument();
  });

  it('adds a contact who already works there', async () => {
    const requests = fakeApi({
      ...NORTHGATE,
      'POST /api/contacts': () => ({ status: 201, body: makeContact({ id: 8, name: 'Ivy Chen' }) }),
    });
    renderAt('/organizations/1');
    const dialog = await openDialog('Add contact');
    expect(dialog.getByRole('combobox', { name: /Organization/ })).toHaveValue('Northgate Logistics');
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Ivy Chen');
    await userEvent.click(dialog.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Added Ivy Chen.')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({ name: 'Ivy Chen', organization_id: 1 });
  });

  it('adds a deal already linked to it', async () => {
    const requests = fakeApi({
      ...NORTHGATE,
      'POST /api/deals': () => ({ status: 201, body: makeDeal({ id: 10, name: 'Route planning' }) }),
    });
    renderAt('/organizations/1');
    const dialog = await openDialog('Add deal');
    expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northgate Logistics');
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), 'Route planning');
    await userEvent.type(dialog.getByRole('textbox', { name: 'Value' }), '18000');
    await userEvent.click(dialog.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByText('Added Route planning.')).toBeInTheDocument();
    expect(requests.find((r) => r.method === 'POST')?.body).toMatchObject({ organization_id: 1, stage: 'new' });
  });

  it('shows a change to it as soon as it is saved', async () => {
    let organization = makeOrganization();
    fakeApi({
      ...NORTHGATE,
      'GET /api/organizations/1': () => ({ status: 200, body: organization }),
      'PATCH /api/organizations/1': ({ body }) => {
        organization = { ...organization, ...(body as Partial<typeof organization>) };
        return { status: 200, body: organization };
      },
    });
    renderAt('/organizations/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit Northgate Logistics' }));
    await userEvent.type(dialog.getByRole('textbox', { name: 'Name' }), ' Group');
    await userEvent.click(dialog.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved Northgate Logistics Group.')).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: 'Northgate Logistics Group' })).toBeInTheDocument();
  });

  it("leaves the organization out of its contacts' and deals' columns", async () => {
    fakeApi(NORTHGATE);
    renderAt('/organizations/1');
    await screen.findByText('Operations Director');
    await screen.findByRole('link', { name: 'Northgate renewal' });
    expect(columnHeadings('Contacts at Northgate Logistics')).toEqual([
      'Name',
      'Status',
      'Job title',
      'Email',
      'Phone',
      'Actions',
    ]);
    expect(columnHeadings('Deals with Northgate Logistics')).toEqual([
      'Name',
      'Main contact',
      'Stage',
      'Value',
      'Probability',
      'Close date',
      'Actions',
    ]);
  });

  it('opens a contact or a deal when its row is clicked', async () => {
    fakeApi(NORTHGATE);
    const first = renderAt('/organizations/1');
    await userEvent.click(await screen.findByText('Operations Director'));
    expect(first.router.state.location.pathname).toBe('/contacts/7');
    first.unmount();

    const second = renderAt('/organizations/1');
    const deals = await screen.findByRole('table', { name: 'Deals with Northgate Logistics' });
    await userEvent.click(await within(deals).findByText('$48,000'));
    expect(second.router.state.location.pathname).toBe('/deals/9');
  });

  it('edits a contact and a deal from their rows', async () => {
    fakeApi(NORTHGATE);
    renderAt('/organizations/1');
    for (const name of ['Edit Dana Ortiz', 'Edit Northgate renewal']) {
      const dialog = await openDialog(name);
      await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });

  it('stays on the page when a contact there is deleted, and says why when a deal cannot be', async () => {
    fakeApi({
      ...NORTHGATE,
      'GET /api/contacts/7': makeContact({ deal_count: 1, activity_count: 0 }),
      'DELETE /api/contacts/7': () => ({ status: 204 }),
      'GET /api/deals/9': makeDeal(),
      'DELETE /api/deals/9': () => ({ status: 500, body: { detail: 'The database is locked.' } }),
    });
    const { router } = renderAt('/organizations/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Dana Ortiz' }));
    await screen.findByText(/^Delete Dana Ortiz\? The deal they're the main contact for/);
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deleted Dana Ortiz.')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Northgate renewal' }));
    await screen.findByText(/^Delete Northgate renewal\?/);
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('The database is locked.')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/organizations/1');
  });

  it('goes back to the table once it is deleted', async () => {
    fakeApi({ ...NORTHGATE, 'DELETE /api/organizations/1': () => ({ status: 204 }) });
    const { router } = renderAt('/organizations/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await screen.findByText(/^Delete Northgate Logistics\? Its 1 contact/);
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deleted Northgate Logistics.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/organizations');
  });
});
