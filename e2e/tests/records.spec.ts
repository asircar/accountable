import type { Page } from '@playwright/test';
import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { expectToast, pick, row, table } from '../support/ui';

test.beforeEach(() => resetData());

async function northgate() {
  const org = (await api('/organizations?search=Northgate Logistics')).items[0];
  const contacts = (await api(`/organizations/${org.id}/contacts?page_size=100`)).items;
  const deals = (await api(`/organizations/${org.id}/deals?page_size=100`)).items;
  return { org, contacts, deals };
}

test("an organization's page shows its details, contacts and deals, and the links work (ORGS-2)", async ({ page }) => {
  const { org, contacts, deals } = await northgate();
  const detail = await api(`/organizations/${org.id}`);
  await page.goto(`/organizations/${org.id}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Northgate Logistics' })).toBeVisible();
  await expect(page.getByText(detail.notes)).toBeVisible();
  await expect(page.locator('.figure-tile').filter({ hasText: 'Won revenue' })).toContainText(
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(detail.won_revenue_cents / 100),
  );
  for (const c of contacts) await expect(row(page, 'Contacts at Northgate Logistics', c.name)).toBeVisible();
  for (const d of deals) await expect(row(page, 'Deals with Northgate Logistics', d.name)).toBeVisible();
  await expectAccessible(page);

  const someone = contacts[0];
  await row(page, 'Contacts at Northgate Logistics', someone.name).getByRole('link', { name: someone.name }).click();
  await expect(page).toHaveURL(`/contacts/${someone.id}`);
  await expect(page.getByRole('heading', { level: 1, name: someone.name })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Northgate Logistics' }).first().click();
  await expect(page).toHaveURL(`/organizations/${org.id}`);

  const deal = deals[0];
  await row(page, 'Deals with Northgate Logistics', deal.name).getByRole('link', { name: deal.name }).click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible();
  await expectAccessible(page);
});

test("a contact's page shows their organization, their deals and their timeline (CONS-3)", async ({ page }) => {
  const deal = (await api('/deals?sort=stage&page_size=100')).items.find((d: any) => d.main_contact_id && d.stage === 'negotiation');
  const contact = await api(`/contacts/${deal.main_contact_id}`);
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole('heading', { level: 1, name: contact.name })).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', { name: contact.organization_name }).first()).toHaveAttribute(
    'href',
    `/organizations/${contact.organization_id}`,
  );
  if (contact.email) await expect(page.getByRole('link', { name: contact.email })).toHaveAttribute('href', `mailto:${contact.email}`);
  await expect(row(page, `Deals with ${contact.name} as main contact`, deal.name)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Timeline' })).toBeVisible();
  await expectAccessible(page);
});

test("add a contact and a deal from an organization's page, already linked", async ({ page }) => {
  const { org } = await northgate();
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole('button', { name: 'Add contact' }).click();
  const contactDialog = page.getByRole('dialog', { name: 'Add contact' });
  await expect(contactDialog.getByRole('combobox', { name: /Organization/ })).toHaveValue('Northgate Logistics');
  await contactDialog.getByRole('textbox', { name: 'Name' }).fill('Ivy Chen');
  await contactDialog.getByRole('button', { name: 'Add contact' }).click();
  await expectToast(page, 'Added Ivy Chen.');
  await expect(row(page, 'Contacts at Northgate Logistics', 'Ivy Chen')).toBeVisible();

  await page.getByRole('button', { name: 'Add deal' }).click();
  const dealDialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dealDialog.getByRole('combobox', { name: 'Organization' })).toHaveValue('Northgate Logistics');
  await dealDialog.getByRole('textbox', { name: 'Name' }).fill('Northgate route planning');
  await dealDialog.getByRole('textbox', { name: 'Value' }).fill('18000');
  await pick(page, /Main contact/, 'ivy', /Ivy Chen/);
  await dealDialog.getByRole('button', { name: 'Add deal' }).click();
  await expectToast(page, 'Added Northgate route planning.');
  const added = row(page, 'Deals with Northgate Logistics', 'Northgate route planning');
  await expect(added).toContainText('Ivy Chen');
  await expect(added).toContainText('$18,000');
});

test('a deal with no organization shows "No organization" and asks for one on save (DEAL-10)', async ({ page }) => {
  const { org, deals } = await northgate();
  const deal = deals.find((d: any) => d.stage !== 'won' && d.stage !== 'lost') ?? deals[0];
  await api(`/organizations/${org.id}`, { method: 'DELETE' });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('main').getByText('No organization').first()).toBeVisible();
  await expect(page.getByRole('note').filter({ hasText: "This deal's organization was deleted" })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Choose an organization.')).toBeVisible();
  await pick(page, 'Organization', 'bluewater', /Bluewater Shipping/);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectToast(page, `Saved ${deal.name}.`);
  await expect(page.getByRole('main').getByRole('link', { name: 'Bluewater Shipping' }).first()).toBeVisible();
});

test("the warning for a main contact who has moved (concern 3)", async ({ page }) => {
  const deal = (await api('/deals?sort=stage&page_size=100')).items.find((d: any) => d.main_contact_id && d.stage === 'proposal');
  const other = (await api('/organizations?search=Seabreeze')).items[0];
  await api(`/contacts/${deal.main_contact_id}`, { method: 'PATCH', body: { organization_id: other.id } });
  await page.goto(`/deals/${deal.id}`);
  await expect(page.getByRole('note').filter({ hasText: 'Main contact no longer works at this organization' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('dialog').getByRole('note')).toContainText('no longer works at');
});

test("deleting from a record's own page goes back to the list", async ({ page }) => {
  const deal = (await api('/deals?sort=stage')).items[0];
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL('/deals');
  await expectToast(page, `Deleted ${deal.name}.`);
});

/** Makes the page's code run six times slower, as on a small or busy computer. */
async function slowDown(page: Page) {
  const devTools = await page.context().newCDPSession(page);
  await devTools.send('Emulation.setCPUThrottlingRate', { rate: 6 });
}

// Asking for the deleted record again would be a 404, which fails the test as a console error.
for (const { list, caption } of [
  { list: '/organizations', caption: 'Organizations' },
  { list: '/contacts', caption: 'Contacts' },
  { list: '/deals', caption: 'Deals' },
]) {
  test(`${caption}: on a slow computer, a record deleted from its own page is gone from the list`, async ({ page }) => {
    const record = (await api(list)).items[0];
    await page.goto(`${list}/${record.id}`);
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Delete' });
    await expect(confirm).toBeEnabled();
    await slowDown(page);
    await confirm.click();
    await expectToast(page, `Deleted ${record.name}.`);
    await expect(table(page, caption).getByRole('row').nth(1)).toBeVisible();
    await expect(row(page, caption, record.name)).toHaveCount(0);
  });
}

test("a record that doesn't exist says so", async ({ page, browserConsole }) => {
  browserConsole.allowRefusal(404);
  await page.goto('/contacts/99999');
  await expect(page.getByRole('heading', { level: 1, name: "This contact doesn't exist" })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Go to all contacts' })).toBeVisible();
});
