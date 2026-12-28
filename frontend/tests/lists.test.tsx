import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeContact, makeDeal, makeOrganization, makePage } from './records';
import { columnHeadings, fakeApi, renderAt } from './render';

const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!;

describe.each([
  {
    page: 'Organizations',
    noun: 'organizations',
    record: 'organization',
    name: 'Northgate Logistics',
    id: 1,
    otherSort: 'website',
  },
  { page: 'Contacts', noun: 'contacts', record: 'contact', name: 'Dana Ortiz', id: 7, otherSort: 'email' },
  { page: 'Deals', noun: 'deals', record: 'deal', name: 'Northgate renewal', id: 9, otherSort: 'value' },
])('the $page table', ({ page, noun, record, name, id, otherSort }) => {
  const list = `/api/${noun}`;
  const details = `/api/${noun}/${id}`;
  const answers = () => {
    const found = { organization: makeOrganization(), contact: makeContact(), deal: makeDeal() }[record]!;
    return { [`GET ${list}`]: makePage<unknown>([found], { total: 60 }), [`GET ${details}`]: found };
  };

  it("opens a record's page from its row (TAB-4)", async () => {
    fakeApi(answers());
    const { router } = renderAt(`/${noun}`);
    expect(screen.getByRole('heading', { level: 1, name: page })).toBeInTheDocument();
    const row = await rowOf(name);
    expect(within(row).getByRole('link', { name })).toHaveAttribute('href', `/${noun}/${id}`);
    await userEvent.click(row.lastElementChild!);
    expect(router.state.location.pathname).toBe(`/${noun}/${id}`);
  });

  it('sorts by a heading, then reverses it, and starts again from page 1 (TAB-2)', async () => {
    const requests = fakeApi(answers());
    const { router } = renderAt(`/${noun}?sort=${otherSort}&page=2`);
    const heading = screen.getByRole('columnheader', { name: /^Name/ });
    expect(heading).toHaveAttribute('aria-sort', 'none');
    await userEvent.click(within(heading).getByRole('button'));
    expect(heading).toHaveAttribute('aria-sort', 'ascending');
    expect(requests.at(-1)?.query).toMatchObject({ sort: 'name', dir: 'asc', page: '1' });
    await userEvent.click(within(heading).getByRole('button'));
    expect(heading).toHaveAttribute('aria-sort', 'descending');
    expect(requests.at(-1)?.query).toMatchObject({ sort: 'name', dir: 'desc', page: '1' });
    expect(router.state.location.search).toContain('dir=desc');
  });

  it('shows 25 at a time, with buttons for the next and previous page (TAB-3)', async () => {
    const requests = fakeApi(answers());
    const { router } = renderAt(`/${noun}`);
    const pages = await screen.findByRole('navigation', { name: `${page} pages` });
    expect(pages).toHaveTextContent('1–25 of 60');
    expect(within(pages).getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(within(pages).getByRole('button', { name: 'Next' }));
    expect(pages).toHaveTextContent('26–50 of 60');
    await userEvent.click(within(pages).getByRole('button', { name: 'Next' }));
    expect(pages).toHaveTextContent('51–60 of 60');
    expect(within(pages).getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(requests.at(-1)?.query).toMatchObject({ page: '3' });
    await userEvent.click(within(pages).getByRole('button', { name: 'Previous' }));
    expect(router.state.location.search).toBe('?page=2');
  });

  it('still says how many there are on a page past the last one', async () => {
    fakeApi({ [`GET ${list}`]: makePage([], { total: 60, page: 9 }) });
    const { router } = renderAt(`/${noun}?page=9`);
    const pages = await screen.findByRole('navigation', { name: `${page} pages` });
    expect(pages).toHaveTextContent('60 in all');
    expect(within(pages).getByRole('button', { name: 'Next' })).toBeDisabled();
    await userEvent.click(within(pages).getByRole('button', { name: 'Previous' }));
    expect(router.state.location.search).toBe('?page=8');
  });

  it('finds rows, and says so when none match (TAB-1, TAB-6)', async () => {
    const requests = fakeApi({});
    renderAt(`/${noun}?page=4`);
    await userEvent.click(screen.getByRole('searchbox', { name: `Search ${noun}` }));
    // Pasted, because a busy computer can pause between keys for long enough to search for half a word.
    await userEvent.paste('smith');
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText(`No ${noun} match "smith".`)).toBeInTheDocument();
    expect(requests.at(-1)).toMatchObject({ path: list, query: { search: 'smith', page: '1' } });
    expect(screen.queryByRole('navigation', { name: `${page} pages` })).toBeNull();
  });

  it('suggests adding the first record when there are none (TAB-6)', async () => {
    fakeApi({});
    renderAt(`/${noun}`);
    expect(await screen.findByText(`No ${noun} yet. Add the first one.`)).toBeInTheDocument();
  });

  it('says when it is loading', () => {
    fakeApi({ [`GET ${list}`]: () => new Promise(() => {}) });
    renderAt(`/${noun}`);
    expect(screen.getByText(`Loading ${noun}…`)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: page })).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/yet/)).toBeNull();
  });

  it("says what to check when it can't be loaded", async () => {
    fakeApi({ [`GET ${list}`]: () => ({ status: 500 }) });
    renderAt(`/${noun}`);
    expect(
      await screen.findByText(new RegExp(`^The ${noun} couldn't be loaded. Check that npm run dev`)),
    ).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('opens a form to add a record (TAB-4)', async () => {
    fakeApi({});
    renderAt(`/${noun}`);
    await userEvent.click(screen.getByRole('button', { name: `Add ${record}` }));
    const dialog = await screen.findByRole('dialog', { name: `Add ${record}` });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('');
  });

  it("edits a row's record, then puts the focus back where it was (TAB-4)", async () => {
    fakeApi(answers());
    renderAt(`/${noun}`);
    const edit = await screen.findByRole('button', { name: `Edit ${name}` });
    await userEvent.click(edit);
    const dialog = await screen.findByRole('dialog', { name: `Edit ${name}` });
    expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue(name);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(edit).toHaveFocus());
  });

  it("saves a change to a row's record, and shows it in the table (GEN-4)", async () => {
    let saved = Object.values(answers())[1];
    const requests = fakeApi({
      ...answers(),
      [`GET ${list}`]: () => ({ status: 200, body: makePage([saved]) }),
      [`PATCH ${details}`]: ({ body }) => {
        saved = { ...saved, ...(body as object) };
        return { status: 200, body: saved };
      },
    });
    renderAt(`/${noun}`);
    await userEvent.click(await screen.findByRole('button', { name: `Edit ${name}` }));
    const field = within(await screen.findByRole('dialog')).getByRole('textbox', { name: 'Name' });
    await userEvent.clear(field);
    await userEvent.type(field, 'Harbor Freight{Enter}');
    expect(await screen.findByText('Saved Harbor Freight.')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Harbor Freight' })).toBeInTheDocument();
    expect(requests.filter((r) => r.method === 'PATCH')).toMatchObject([
      { path: details, body: { name: 'Harbor Freight' } },
    ]);
  });

  it("deletes a row's record once that's confirmed, then loads the table again (TAB-4)", async () => {
    let remaining = [Object.values(answers())[1]];
    const requests = fakeApi({
      ...answers(),
      [`GET ${list}`]: () => ({ status: 200, body: makePage(remaining) }),
      [`DELETE ${details}`]: () => {
        remaining = [];
        return { status: 204 };
      },
    });
    renderAt(`/${noun}`);
    await userEvent.click(await screen.findByRole('button', { name: `Delete ${name}` }));
    const dialog = await screen.findByRole('alertdialog');
    expect(await within(dialog).findByText(/can't be undone/)).toBeInTheDocument();
    expect(requests.filter((r) => r.method === 'DELETE')).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(`Deleted ${name}.`)).toBeInTheDocument();
    expect(await screen.findByText(`No ${noun} yet. Add the first one.`)).toBeInTheDocument();
  });
});

describe('what the Organizations table shows (ORGS-1)', () => {
  it('has its columns, with the website as a link', async () => {
    fakeApi({
      'GET /api/organizations': makePage([
        makeOrganization({ contact_count: 1200, open_deal_count: 3, open_pipeline_cents: 4_800_050 }),
        makeOrganization({ id: 2, name: 'Bluebird Bakery', website: null, industry: null }),
      ]),
    });
    renderAt('/organizations');
    const northgate = await rowOf('Northgate Logistics');
    expect(columnHeadings('Organizations')).toEqual([
      'Name',
      'Industry',
      'Website',
      'Contacts',
      'Open deals',
      'Open pipeline',
      'Actions',
    ]);
    expect(within(northgate).getByRole('link', { name: 'northgate.example' })).toHaveAttribute(
      'href',
      'https://northgate.example',
    );
    expect([...northgate.cells].slice(3, 6).map((cell) => cell.textContent)).toEqual(['1,200', '3', '$48,000.50']);
    expect([...(await rowOf('Bluebird Bakery')).cells].slice(1, 3).map((cell) => cell.textContent)).toEqual(['', '']);
  });
});

describe('what the Contacts table shows', () => {
  it('has its columns, with links to the organization and the email address (CONS-1)', async () => {
    fakeApi({
      'GET /api/contacts': makePage([
        makeContact(),
        makeContact({
          id: 8,
          name: 'Robin Vega',
          status: 'lead',
          organization_id: null,
          organization_name: null,
          email: null,
          phone: null,
          job_title: null,
        }),
      ]),
    });
    renderAt('/contacts');
    const dana = await rowOf('Dana Ortiz');
    expect(columnHeadings('Contacts')).toEqual([
      'Name',
      'Status',
      'Organization',
      'Job title',
      'Email',
      'Phone',
      'Actions',
    ]);
    expect([...dana.cells].slice(1, 6).map((cell) => cell.textContent)).toEqual([
      'Qualified',
      'Northgate Logistics',
      'Operations Director',
      'dana@northgate.example',
      '312-555-0142',
    ]);
    expect(within(dana).getByRole('link', { name: 'Northgate Logistics' })).toHaveAttribute('href', '/organizations/1');
    expect(within(dana).getByRole('link', { name: 'dana@northgate.example' })).toHaveAttribute(
      'href',
      'mailto:dana@northgate.example',
    );
    const robin = await rowOf('Robin Vega');
    expect([...robin.cells].slice(1, 6).map((cell) => cell.textContent)).toEqual([
      'Lead',
      'No organization',
      '',
      '',
      '',
    ]);
  });

  it('filters by status, and keeps the filter in the address (CONS-2)', async () => {
    const requests = fakeApi({});
    const { router } = renderAt('/contacts?page=3');
    await userEvent.click(screen.getByRole('radio', { name: 'Customer' }));
    expect(router.state.location.search).toBe('?status=customer');
    expect(await screen.findByText('No customers yet.')).toBeInTheDocument();
    expect(requests.at(-1)?.query).toMatchObject({ status: 'customer', page: '1' });
    await userEvent.click(screen.getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).toBe('');
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it("ignores a status in the address that doesn't exist", async () => {
    const requests = fakeApi({});
    renderAt('/contacts?status=vip');
    expect(await screen.findByText('No contacts yet. Add the first one.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
    expect(requests[0].query).not.toHaveProperty('status');
  });
});

describe('what the Deals table shows (DEALS-1)', () => {
  it('has its columns, marks late deals, and starts sorted by stage', async () => {
    const requests = fakeApi({
      'GET /api/deals': makePage([
        makeDeal(),
        makeDeal({
          id: 10,
          name: 'Fraud alerts',
          stage: 'negotiation',
          is_late: true,
          close_date: '2026-11-02',
          organization_id: null,
          organization_name: null,
          main_contact_id: null,
          main_contact_name: null,
        }),
      ]),
    });
    renderAt('/deals');
    const renewal = await rowOf('Northgate renewal');
    expect(columnHeadings('Deals')).toEqual([
      'Name',
      'Organization',
      'Main contact',
      'Stage',
      'Value',
      'Probability',
      'Close date',
      'Actions',
    ]);
    expect([...renewal.cells].slice(1, 7).map((cell) => cell.textContent)).toEqual([
      'Northgate Logistics',
      'Dana Ortiz',
      'Proposal',
      '$48,000',
      '40%',
      'Dec 20, 2026',
    ]);
    expect(within(renewal).getByRole('link', { name: 'Dana Ortiz' })).toHaveAttribute('href', '/contacts/7');
    const alerts = await rowOf('Fraud alerts');
    expect([...alerts.cells].slice(1, 3).map((cell) => cell.textContent)).toEqual(['No organization', 'None']);
    expect(alerts.cells[6]).toHaveTextContent('Nov 2, 2026');
    expect(within(alerts).getByText('Late')).toBeInTheDocument();
    expect(within(renewal).queryByText('Late')).toBeNull();
    expect(requests[0].query).toMatchObject({ sort: 'stage', dir: 'asc', page: '1' });
  });
});

describe('a table and the Back button (TAB-5)', () => {
  it('goes back to the page and sort that were showing', async () => {
    const requests = fakeApi({ 'GET /api/deals': makePage([makeDeal()], { total: 60 }) });
    const { router } = renderAt('/deals?sort=value&dir=desc');
    await userEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(screen.getByText('26–50 of 60')).toBeInTheDocument();
    await act(() => router.navigate(-1));
    expect(screen.getByText('1–25 of 60')).toBeInTheDocument();
    expect(requests.at(-1)?.query).toMatchObject({ sort: 'value', dir: 'desc', page: '1' });
    expect(screen.getByRole('columnheader', { name: /^Value/ })).toHaveAttribute('aria-sort', 'descending');
  });
});
