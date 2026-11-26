import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactForm, contactSchema } from '../src/components/ContactForm';
import {
  contactAfterOrganizationChange,
  dealDefaults,
  DealForm,
  dealSchema,
  mainContactMoved,
  onStageChosen,
} from '../src/components/DealForm';
import { fakeApi, renderWithApp } from './render';

afterEach(() => vi.unstubAllGlobals());

describe('the deal form', () => {
  it('fills in the stage probability and a close date 30 days ahead for a new deal (concern 9)', () => {
    expect(dealDefaults(null, { today: '2026-11-25' })).toMatchObject({ stage: 'new', probability: '5', close_date: '2026-12-25' });
    expect(dealDefaults(null, { stage: 'proposal', today: '2026-11-25' })).toMatchObject({ probability: '40' });
    expect(dealDefaults(null, { stage: 'won', today: '2026-11-25' })).toMatchObject({ probability: '100', close_date: '2026-11-25' });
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
    expect(mainContactMoved({ main_contact_id: null, main_contact_organization_id: null, organization_id: 1 })).toBe(false);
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
      'POST /api/contacts': () => ({ status: 422, body: { errors: { email: 'That email is taken.', status: 'Pick one.' } } }),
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
      'POST /api/contacts': (body) => ({ status: 201, body: { id: 1, ...(body as object), organization_name: null } }),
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
});
