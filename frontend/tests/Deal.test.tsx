import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { DealSaved } from '../src/api/types';
import { makeDeal } from './records';
import { fakeApi, renderAt } from './render';

/** Opens a deal's page and waits for it. */
async function showDeal(fields: Partial<DealSaved> = {}) {
  fakeApi({ 'GET /api/deals/9': makeDeal(fields) });
  renderAt('/deals/9');
  await screen.findByRole('heading', { level: 1, name: 'Northgate renewal' });
}

function details() {
  return screen.getByRole('region', { name: 'Details' });
}

describe("a deal's page (DEALS-2)", () => {
  it('shows an open deal with its figures, and links to its organization and main contact', async () => {
    await showDeal();
    expect(screen.getByText('$48,000')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('Usual for Proposal: 40%')).toBeInTheDocument();
    expect(screen.getByText('$19,200')).toBeInTheDocument();
    expect(screen.getByText('Expected close date')).toBeInTheDocument();
    expect(screen.getByText('Dec 20, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Late')).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    expect(within(details()).getByRole('link', { name: 'Northgate Logistics' })).toHaveAttribute(
      'href',
      '/organizations/1',
    );
    expect(within(details()).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
  });

  it('marks a late deal (DEAL-8)', async () => {
    await showDeal({ is_late: true, close_date: '2026-11-20' });
    expect(screen.getByText('Late')).toBeInTheDocument();
  });

  it('expects nothing more from a closed deal (DEAL-9)', async () => {
    await showDeal({ stage: 'won', furthest_stage: 'won', probability: 100, expected_cents: 0 });
    expect(screen.getByText('Always, when won')).toBeInTheDocument();
    expect(screen.getByText('Closed deals expect nothing more')).toBeInTheDocument();
    expect(screen.getByText('Close date')).toBeInTheDocument();
  });

  it('says its organization was deleted (DEAL-10)', async () => {
    await showDeal({
      organization_id: null,
      organization_name: null,
      main_contact_id: null,
      main_contact_name: null,
      main_contact_organization_id: null,
    });
    expect(screen.getByRole('note')).toHaveTextContent("This deal's organization was deleted");
    expect(within(details()).getByText('No organization')).toBeInTheDocument();
    expect(within(details()).getByText('No main contact')).toBeInTheDocument();
  });

  it('warns when the main contact has moved (concern 3)', async () => {
    await showDeal({ main_contact_organization_id: 2 });
    expect(screen.getByRole('note')).toHaveTextContent('Main contact no longer works at this organization.');
  });

  it("says when the deal doesn't exist", async () => {
    fakeApi({});
    renderAt('/deals/9');
    expect(await screen.findByRole('heading', { name: "This deal doesn't exist" })).toBeInTheDocument();
  });

  it('says when winning it makes its main contact a customer (PIPE-8)', async () => {
    fakeApi({
      'GET /api/deals/9': makeDeal(),
      'PATCH /api/deals/9': () => ({
        status: 200,
        body: makeDeal({ stage: 'won', became_customer: { id: 7, name: 'Dana Ortiz' } }),
      }),
    });
    renderAt('/deals/9');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Northgate renewal' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Northgate renewal won. Dana Ortiz is now a customer.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('goes back to the table straight away when it is deleted', async () => {
    fakeApi({ 'GET /api/deals/9': makeDeal(), 'DELETE /api/deals/9': () => ({ status: 204 }) });
    const { router } = renderAt('/deals/9');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog');
    await within(confirm).findByText(/^Delete Northgate renewal\?/);
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Deleted Northgate renewal.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/deals');
  });

  it("says so on the table when it couldn't be deleted after all", async () => {
    fakeApi({
      'GET /api/deals/9': makeDeal(),
      'DELETE /api/deals/9': () => ({ status: 500, body: { detail: 'The database is locked.' } }),
    });
    const { router } = renderAt('/deals/9');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog');
    await within(confirm).findByText(/^Delete Northgate renewal\?/);
    await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText("Northgate renewal couldn't be deleted. The database is locked."),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/deals');
  });
});
