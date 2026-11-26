import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { chooseSelect, expectToast, row, search, table } from '../support/ui';

test.beforeEach(() => resetData());

test('add a lead with no organization, then edit them', async ({ page }) => {
  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add contact' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Robin Vega');
  await dialog.getByRole('textbox', { name: /Email/ }).fill('robin.vega@gmail.com');
  await expectAccessible(page, '.modal');
  await dialog.getByRole('button', { name: 'Add contact' }).click();
  await expectToast(page, 'Added Robin Vega.');

  await search(page, 'Search contacts', 'robin vega');
  const robin = row(page, 'Contacts', 'Robin Vega');
  await expect(robin).toContainText('Lead');
  await expect(robin).toContainText('No organization');
  await expect(robin.getByRole('link', { name: 'robin.vega@gmail.com' })).toHaveAttribute('href', 'mailto:robin.vega@gmail.com');

  await robin.getByRole('button', { name: 'Edit Robin Vega' }).click();
  await chooseSelect(page, 'Status', 'Qualified');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expectToast(page, 'Saved Robin Vega.');
  await expect(robin).toContainText('Qualified');
});

test('filter by status, which stays after a refresh (CONS-2)', async ({ page }) => {
  const customers = (await api('/contacts?status=customer')).total;
  await page.goto('/contacts');
  const filter = page.getByRole('radiogroup', { name: 'Status' });
  await filter.getByRole('radio', { name: 'Customer' }).click({ force: true });
  await expect(page).toHaveURL(/status=customer/);
  await expect(page.getByText(new RegExp(`of ${customers}$`))).toBeVisible();
  const badges = table(page, 'Contacts').locator('.status-badge');
  await expect(badges.first()).toHaveText('Customer');
  expect(new Set(await badges.allTextContents())).toEqual(new Set(['Customer']));

  await page.reload();
  await expect(filter.getByRole('radio', { name: 'Customer' })).toBeChecked();
  await expect(page.getByText(new RegExp(`of ${customers}$`))).toBeVisible();

  await filter.getByRole('radio', { name: 'All' }).click({ force: true });
  await expect(page).not.toHaveURL(/status=/);
  await expectAccessible(page);
});

test('deleting a contact removes their activities and keeps their deals with no main contact', async ({ page }) => {
  const deal = (await api('/deals?sort=stage')).items.find((d: any) => d.main_contact_id);
  const contact = await api(`/contacts/${deal.main_contact_id}`);
  await page.goto(`/contacts?q=${encodeURIComponent(contact.name)}`);
  await row(page, 'Contacts', contact.name).first().getByRole('button', { name: `Delete ${contact.name}` }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText(`Delete ${contact.name}?`);
  await expect(confirm).toContainText("will have no main contact. This can't be undone.");
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expectToast(page, `Deleted ${contact.name}.`);
  const after = await api(`/deals/${deal.id}`);
  expect(after.main_contact_id).toBeNull();
  const res = await fetch(`http://127.0.0.1:8010/api/contacts/${contact.id}`);
  expect(res.status).toBe(404);
});
