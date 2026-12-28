import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContactForm, contactSchema } from '../src/components/ContactForm';
import {
  contactAfterOrganizationChange,
  dealDefaults,
  DealForm,
  dealSchema,
  mainContactMoved,
  onStageChosen,
} from '../src/components/DealForm';
import { OrganizationForm } from '../src/components/OrganizationForm';
import { makeContact, makeDeal, makeOrganization, makePage, TODAY } from './records';
import { fakeApi, renderWithApp } from './render';

// Only the date is set, so typing and waiting still take real time.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T09:00:00`) });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the deal form', () => {
  it('fills in the stage probability and a close date 30 days ahead for a new deal (concern 9)', () => {
    expect(dealDefaults(null, { today: '2026-11-25' })).toMatchObject({
      stage: 'new',
      probability: '5',
      close_date: '2026-12-25',
    });
    expect(dealDefaults(null, { stage: 'proposal', today: '2026-11-25' })).toMatchObject({ probability: '40' });
    expect(dealDefaults(null, { stage: 'won', today: '2026-11-25' })).toMatchObject({
      probability: '100',
      close_date: '2026-11-25',
    });
  });

  it("fills in the probability from the stage, and today's date for Won or Lost (DEAL-4, DEAL-5)", () => {
    expect(onStageChosen({ stage: 'new', close_date: '2027-01-10' }, 'negotiation', '2026-11-25')).toEqual({
      probability: '70',
      close_date: '2027-01-10',
    });
    expect(onStageChosen({ stage: 'new', close_date: '2027-01-10' }, 'won', '2026-11-25')).toEqual({
      probability: '100',
      close_date: '2026-11-25',
    });
  });

  it("clears a main contact who doesn't work at a newly chosen organization (concern 3)", () => {
    const dana = { id: 7, name: 'Dana', organization_id: 1 };
    expect(contactAfterOrganizationChange(dana, { id: 2, name: 'Other' })).toBeNull();
    expect(contactAfterOrganizationChange(dana, { id: 1, name: 'Acme' })).toBe(dana);
    expect(contactAfterOrganizationChange(dana, null)).toBeNull();
  });

  it('spots a main contact who has moved', () => {
    expect(mainContactMoved({ main_contact_id: 7, main_contact_organization_id: 2, organization_id: 1 })).toBe(true);
    expect(mainContactMoved({ main_contact_id: 7, main_contact_organization_id: 1, organization_id: 1 })).toBe(false);
    expect(mainContactMoved({ main_contact_id: null, main_contact_organization_id: null, organization_id: 1 })).toBe(
      false,
    );
  });

  it('needs an organization, a value and a close date (DEAL-1)', () => {
    const result = dealSchema.safeParse({
      name: 'X',
      organization: null,
      main_contact: null,
      stage: 'new',
      value: 'lots',
      probability: '105',
      close_date: null,
    });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(result.error!.issues.map((i) => [i.path[0], i.message]));
    expect(messages).toEqual({
      organization: 'Choose an organization.',
      value: 'Enter a value of $0 or more.',
      probability: 'Enter a probability from 0 to 100%.',
      close_date: 'Choose a close date.',
    });
  });

  it("won't send a deal without an organization", async () => {
    const calls = fakeApi({});
    renderWithApp(<DealForm deal={null} onSaved={() => {}} onCancel={() => {}} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Fleet tracking');
    await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '5000');
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    expect(await screen.findByText('Choose an organization.')).toBeInTheDocument();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('sends a new deal with its organization, contact and value in cents', async () => {
    const calls = fakeApi({
      'GET /api/organizations/1/contacts': makePage([makeContact()]),
      'POST /api/deals': () => ({ status: 201, body: makeDeal() }),
    });
    const onSaved = vi.fn();
    renderWithApp(
      <DealForm
        deal={null}
        stage="proposal"
        organization={{ id: 1, name: 'Northgate Logistics' }}
        onSaved={onSaved}
        onCancel={() => {}}
      />,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), ' Northgate renewal ');
    await userEvent.type(screen.getByRole('textbox', { name: 'Value' }), '48,000.50');
    await userEvent.type(screen.getByRole('combobox', { name: /Main contact/ }), 'dana');
    await userEvent.click(await screen.findByRole('option', { name: /^Dana Ortiz/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Add deal' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(makeDeal()));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Northgate renewal',
      organization_id: 1,
      main_contact_id: 7,
      stage: 'proposal',
      value_cents: 4_800_050,
      probability: 40,
      close_date: '2026-12-25',
    });
  });

  it('locks the probability and closes the deal today when Won is chosen (DEAL-4, DEAL-5)', async () => {
    const calls = fakeApi({ 'PATCH /api/deals/9': () => ({ status: 200, body: makeDeal({ stage: 'won' }) }) });
    const onSaved = vi.fn();
    renderWithApp(<DealForm deal={makeDeal()} onSaved={onSaved} onCancel={() => {}} />);
    expect(screen.getByRole('group', { name: 'Expected close date' })).toHaveTextContent('12/20/2026');
    await userEvent.click(screen.getByRole('button', { name: /Stage$/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Won' }));

    const probability = screen.getByRole('textbox', { name: /Probability/ });
    expect(probability).toHaveValue('100');
    expect(probability).toBeDisabled();
    expect(probability).toHaveAccessibleDescription('Always 100% when won');
    expect(screen.getByRole('group', { name: 'Close date' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({
      stage: 'won',
      probability: 100,
      close_date: TODAY,
    });
  });

  it('says a lost deal is always 0%', () => {
    fakeApi({});
    renderWithApp(<DealForm deal={makeDeal({ stage: 'lost' })} onSaved={() => {}} onCancel={() => {}} />);
    expect(screen.getByRole('textbox', { name: /Probability/ })).toHaveAccessibleDescription('Always 0% when lost');
  });

  it('empties the main contact when another organization is chosen (concern 3)', async () => {
    fakeApi({
      'GET /api/organizations': makePage([makeOrganization({ id: 2, name: 'Bluewater Shipping', industry: null })]),
    });
    renderWithApp(<DealForm deal={makeDeal()} onSaved={() => {}} onCancel={() => {}} />);
    const contact = screen.getByRole('combobox', { name: /Main contact/ });
    expect(contact).toHaveValue('Dana Ortiz');
    const organization = screen.getByRole('combobox', { name: 'Organization' });
    await userEvent.clear(organization);
    await userEvent.type(organization, 'blue');
    await userEvent.click(await screen.findByRole('option', { name: 'Bluewater Shipping' }));
    expect(organization).toHaveValue('Bluewater Shipping');
    await waitFor(() => expect(contact).toHaveValue(''));
  });

  it('warns that the organization was deleted (DEAL-10)', () => {
    fakeApi({});
    renderWithApp(
      <DealForm
        deal={makeDeal({ organization_id: null, organization_name: null, main_contact_id: null })}
        onSaved={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole('note')).toHaveTextContent("This deal's organization was deleted.");
    expect(screen.getByRole('combobox', { name: 'Organization' })).toHaveValue('');
  });

  it('warns that the main contact works somewhere else now (concern 3)', () => {
    fakeApi({});
    renderWithApp(
      <DealForm deal={makeDeal({ main_contact_organization_id: 2 })} onSaved={() => {}} onCancel={() => {}} />,
    );
    expect(screen.getByRole('note')).toHaveTextContent('Dana Ortiz no longer works at Northgate Logistics.');
  });

  it("shows the server's message about the main contact next to that field", async () => {
    fakeApi({
      'PATCH /api/deals/9': () => ({
        status: 422,
        body: { errors: { main_contact_id: "Dana Ortiz doesn't work at Northgate Logistics." } },
      }),
    });
    const onSaved = vi.fn();
    renderWithApp(<DealForm deal={makeDeal()} onSaved={onSaved} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Main contact/ })).toHaveAccessibleDescription(
        "Dana Ortiz doesn't work at Northgate Logistics.",
      ),
    );
    expect(onSaved).not.toHaveBeenCalled();
  });
});

describe('the organization form', () => {
  it('needs a name', async () => {
    const calls = fakeApi({});
    renderWithApp(<OrganizationForm organization={null} onSaved={() => {}} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
    expect(await screen.findByText('Enter a name for the organization.')).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('starts from the organization being edited, and sends emptied fields as nothing', async () => {
    const calls = fakeApi({ 'PATCH /api/organizations/1': () => ({ status: 200, body: makeOrganization() }) });
    const onSaved = vi.fn();
    renderWithApp(
      <OrganizationForm
        organization={makeOrganization({ website: 'https://northgate.example', notes: 'Renews in May.' })}
        onSaved={onSaved}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Northgate Logistics');
    await userEvent.clear(screen.getByRole('textbox', { name: /Website/ }));
    await userEvent.type(screen.getByRole('textbox', { name: /Notes/ }), ' Ask for Dana. ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls).toEqual([
      {
        method: 'PATCH',
        path: '/api/organizations/1',
        query: {},
        body: {
          name: 'Northgate Logistics',
          website: null,
          industry: 'Logistics',
          notes: 'Renews in May. Ask for Dana.',
        },
      },
    ]);
  });

  it('keeps what was typed when the name is taken, and says so next to it (ORG-1)', async () => {
    const message = 'An organization called bluewater shipping already exists.';
    fakeApi({ 'POST /api/organizations': () => ({ status: 422, body: { errors: { name: message } } }) });
    const onSaved = vi.fn();
    renderWithApp(<OrganizationForm organization={null} onSaved={onSaved} onCancel={() => {}} />);
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.type(name, 'bluewater shipping');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
    await waitFor(() => expect(name).toHaveAccessibleDescription(message));
    expect(name).toHaveValue('bluewater shipping');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("says so when the server can't be reached", async () => {
    fakeApi({
      'POST /api/organizations': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    renderWithApp(<OrganizationForm organization={null} onSaved={() => {}} onCancel={() => {}} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Acme');
    await userEvent.click(screen.getByRole('button', { name: 'Add organization' }));
    expect(await screen.findByText(/^Accountable can't reach its server\./)).toBeInTheDocument();
  });
});

describe('the contact form', () => {
  it('checks the email looks like one', () => {
    const base = { name: 'Dana', phone: '', job_title: '', organization: null, status: 'lead' as const };
    expect(contactSchema.safeParse({ ...base, email: 'dana@acme' }).success).toBe(false);
    expect(contactSchema.safeParse({ ...base, email: '' }).success).toBe(true);
    expect(contactSchema.safeParse({ ...base, email: 'dana@acme.com' }).success).toBe(true);
  });

  it("shows the server's messages next to their fields and keeps what was typed (GEN-14)", async () => {
    fakeApi({
      'POST /api/contacts': () => ({
        status: 422,
        body: { errors: { email: 'That email is taken.', status: 'Pick one.' } },
      }),
    });
    const onSaved = vi.fn();
    renderWithApp(<ContactForm contact={null} onSaved={onSaved} onCancel={() => {}} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Dana Ortiz');
    await userEvent.type(screen.getByRole('textbox', { name: /Email/ }), 'dana@acme.com');
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('That email is taken.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Dana Ortiz');
    expect(screen.getByRole('textbox', { name: /Email/ })).toHaveValue('dana@acme.com');
    expect(screen.getByRole('textbox', { name: /Email/ })).toHaveAttribute('aria-invalid', 'true');
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('sends what was typed, tidied, and starts a new contact as a lead', async () => {
    const calls = fakeApi({
      'POST /api/contacts': ({ body }) => ({
        status: 201,
        body: { id: 1, ...(body as object), organization_name: null },
      }),
    });
    const onSaved = vi.fn();
    renderWithApp(<ContactForm contact={null} onSaved={onSaved} onCancel={() => {}} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), '  Lee Park ');
    await userEvent.click(screen.getByRole('button', { name: 'Add contact' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      name: 'Lee Park',
      email: null,
      phone: null,
      job_title: null,
      organization_id: null,
      status: 'lead',
    });
  });

  it('starts from the contact being edited, and can take them out of their organization', async () => {
    const calls = fakeApi({ 'PATCH /api/contacts/7': () => ({ status: 200, body: makeContact() }) });
    const onSaved = vi.fn();
    renderWithApp(
      <ContactForm contact={makeContact({ phone: null, status: 'customer' })} onSaved={onSaved} onCancel={() => {}} />,
    );
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Dana Ortiz');
    expect(screen.getByRole('textbox', { name: /Phone/ })).toHaveValue('');
    expect(screen.getByRole('button', { name: /Status$/ })).toHaveTextContent('Customer');
    expect(screen.getByRole('combobox', { name: /Organization/ })).toHaveValue('Northgate Logistics');
    await userEvent.click(screen.getAllByRole('button', { name: /Remove Northgate Logistics/ })[0]);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      name: 'Dana Ortiz',
      email: 'dana@northgate.example',
      phone: null,
      job_title: 'Operations Director',
      organization_id: null,
      status: 'customer',
    });
  });

  it('changes the status', async () => {
    const calls = fakeApi({ 'PATCH /api/contacts/7': () => ({ status: 200, body: makeContact() }) });
    renderWithApp(<ContactForm contact={makeContact()} onSaved={() => {}} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: /Status$/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Lead' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls.find((c) => c.method === 'PATCH')?.body).toMatchObject({ status: 'lead' }));
  });
});
