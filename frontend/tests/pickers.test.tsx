import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { ContactPicker, type PickedContact } from '../src/components/ContactPicker';
import { OrganizationPicker, type Picked } from '../src/components/OrganizationPicker';
import { makeContact, makeOrganization, makePage } from './records';
import { fakeApi, renderWithApp } from './render';

const NORTHGATE = makeOrganization({ id: 1, name: 'Northgate Logistics', industry: 'Logistics' });
const BLUEWATER = makeOrganization({ id: 2, name: 'Bluewater Shipping', industry: null });

/** Shows a picker that keeps its choice, as a form does, with the choice in words under it. */
function showOrganizationPicker(start: Picked | null, optional = false) {
  function Kept() {
    const [value, setValue] = useState(start);
    return (
      <>
        <OrganizationPicker value={value} onChange={setValue} optional={optional} />
        <output>{value ? `Chosen: ${value.name} (${value.id})` : 'Nothing chosen'}</output>
      </>
    );
  }
  return renderWithApp(<Kept />);
}

function showContactPicker(organization: Picked | null, start: PickedContact | null = null) {
  function Kept() {
    const [value, setValue] = useState(start);
    return (
      <>
        <ContactPicker organization={organization} value={value} onChange={setValue} />
        <output>{value ? `Chosen: ${value.name}, from ${value.organization_id}` : 'Nothing chosen'}</output>
      </>
    );
  }
  return renderWithApp(<Kept />);
}

describe('the organization picker', () => {
  it('searches the server for what is typed, and picks one of the answers', async () => {
    const requests = fakeApi({
      'GET /api/organizations': ({ query }) => ({
        status: 200,
        body: makePage([NORTHGATE, BLUEWATER].filter((o) => o.name.toLowerCase().includes(query.search))),
      }),
    });
    showOrganizationPicker(null);
    await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'north');
    const option = await screen.findByRole('option', { name: /^Northgate Logistics/ });
    expect(option).toHaveTextContent('Logistics');
    await waitFor(() => expect(requests.map((r) => r.query.search)).toContain('north'));
    await userEvent.click(option);
    expect(screen.getByText('Chosen: Northgate Logistics (1)')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northgate Logistics');
  });

  it('never offers a choice that does not match, even before the server answers', async () => {
    fakeApi({
      'GET /api/organizations': ({ query }) =>
        query.search ? new Promise<never>(() => {}) : { status: 200, body: makePage([NORTHGATE, BLUEWATER]) },
    });
    showOrganizationPicker(null);
    await userEvent.click(screen.getByRole('button', { name: /Show organizations/ }));
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'blue');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Bluewater Shipping']);
    await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'zzz');
    expect(await screen.findByText('Searching…')).toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    fakeApi({});
    showOrganizationPicker(null);
    await userEvent.type(screen.getByRole('combobox', { name: 'Organization' }), 'zzz');
    expect(await screen.findByText('No organizations match.')).toBeInTheDocument();
  });

  it("offers the organization already chosen, even when it isn't among the first the server sends", async () => {
    fakeApi({ 'GET /api/organizations': makePage([BLUEWATER]) });
    showOrganizationPicker({ id: 1, name: 'Northgate Logistics' });
    await userEvent.click(screen.getByRole('button', { name: /Show organizations/ }));
    expect(await screen.findByRole('option', { name: 'Bluewater Shipping' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Northgate Logistics' })).toHaveAttribute('aria-selected', 'true');
  });

  it('can be emptied only when it is optional', async () => {
    fakeApi({});
    const { unmount } = showOrganizationPicker({ id: 1, name: 'Northgate Logistics' });
    expect(screen.queryByRole('button', { name: /Remove Northgate Logistics/ })).toBeNull();
    unmount();

    showOrganizationPicker({ id: 1, name: 'Northgate Logistics' }, true);
    await userEvent.click(screen.getAllByRole('button', { name: /Remove Northgate Logistics/ })[0]);
    expect(screen.getByText('Nothing chosen')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Organization/ })).toHaveValue('');
  });
});

describe('the main contact picker (DEAL-2)', () => {
  const northgate = { id: 1, name: 'Northgate Logistics' };

  it('needs an organization first', () => {
    const requests = fakeApi({});
    showContactPicker(null);
    const input = screen.getByRole('combobox', { name: /Main contact/ });
    expect(input).toBeDisabled();
    expect(input).toHaveAttribute('placeholder', 'Choose an organization first');
    expect(requests).toEqual([]);
  });

  it("offers that organization's contacts, found by name or job title", async () => {
    fakeApi({
      'GET /api/organizations/1/contacts': makePage([
        makeContact({ id: 7, name: 'Dana Ortiz', job_title: 'Operations Director' }),
        makeContact({ id: 8, name: 'Lee Park', job_title: null }),
      ]),
    });
    showContactPicker(northgate);
    await userEvent.click(screen.getByRole('button', { name: /Show contacts/ }));
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
      'Dana OrtizOperations Director',
      'Lee Park',
    ]);
    await userEvent.type(screen.getByRole('combobox', { name: /Main contact/ }), 'director');
    const matches = screen.getAllByRole('option');
    expect(matches).toHaveLength(1);
    await userEvent.click(matches[0]);
    expect(screen.getByText('Chosen: Dana Ortiz, from 1')).toBeInTheDocument();
  });

  it('says whose contacts do not match', async () => {
    fakeApi({});
    showContactPicker(northgate);
    await userEvent.type(screen.getByRole('combobox', { name: /Main contact/ }), 'zzz');
    expect(await screen.findByText('No contacts at Northgate Logistics match.')).toBeInTheDocument();
  });

  it('can be emptied', async () => {
    fakeApi({});
    showContactPicker(northgate, { id: 7, name: 'Dana Ortiz', organization_id: 1 });
    expect(screen.getByRole('combobox', { name: /Main contact/ })).toHaveValue('Dana Ortiz');
    await userEvent.click(screen.getAllByRole('button', { name: /Remove Dana Ortiz/ })[0]);
    expect(screen.getByText('Nothing chosen')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /Main contact/ })).toHaveValue('');
  });
});
