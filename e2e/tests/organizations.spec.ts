import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { expectToast, row, search, table } from '../support/ui';

test.beforeEach(() => resetData());

test('the table shows its columns, pages and sorts', async ({ page }) => {
  await page.goto('/organizations');
  const orgs = table(page, 'Organizations');
  for (const heading of ['Name', 'Industry', 'Website', 'Contacts', 'Open deals', 'Open pipeline']) {
    await expect(orgs.getByRole('columnheader', { name: new RegExp(`^${heading}`) })).toBeVisible();
  }
  await expect(page.getByText('1–25 of 40')).toBeVisible();
  await expect(orgs.getByRole('row')).toHaveCount(26);
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('26–40 of 40')).toBeVisible();
  await expect(page).toHaveURL(/page=2/);

  const lastByName = (await api('/organizations?sort=name&dir=desc')).items[0].name;
  await orgs.getByRole('columnheader', { name: /^Name/ }).getByRole('button').click();
  await expect(orgs.getByRole('columnheader', { name: /^Name/ })).toHaveAttribute('aria-sort', 'descending');
  await expect(page.getByText('1–25 of 40')).toBeVisible();
  await expect(orgs.getByRole('row').nth(1)).toContainText(lastByName);

  const biggest = (await api('/organizations?sort=open_pipeline&dir=desc')).items[0].name;
  await orgs.getByRole('columnheader', { name: /^Open pipeline/ }).getByRole('button').click();
  await orgs.getByRole('columnheader', { name: /^Open pipeline/ }).getByRole('button').click();
  await expect(orgs.getByRole('row').nth(1)).toContainText(biggest);
  await expectAccessible(page);
});

test('add, find, edit and delete an organization', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await expectAccessible(page, '.modal');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Zephyr Analytics');
  await dialog.getByRole('textbox', { name: /Industry/ }).fill('Software');
  await dialog.getByRole('textbox', { name: /Website/ }).fill('zephyr.io');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expectToast(page, 'Added Zephyr Analytics.');
  await expect(dialog).toBeHidden();

  await search(page, 'Search organizations', 'zephyr');
  const zephyr = row(page, 'Organizations', 'Zephyr Analytics');
  await expect(zephyr).toContainText('Software');
  await expect(zephyr.getByRole('link', { name: 'zephyr.io' })).toHaveAttribute('href', 'https://zephyr.io');

  await zephyr.getByRole('button', { name: 'Edit Zephyr Analytics' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit Zephyr Analytics' });
  await edit.getByRole('textbox', { name: /Industry/ }).fill('Data platforms');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expectToast(page, 'Saved Zephyr Analytics.');
  await expect(zephyr).toContainText('Data platforms');

  await zephyr.getByRole('button', { name: 'Delete Zephyr Analytics' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText("Delete Zephyr Analytics? It has no contacts or deals. This can't be undone.");
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expectToast(page, 'Deleted Zephyr Analytics.');
  await expect(page.getByText('No organizations match "zephyr".')).toBeVisible();
});

test('deleting asks first and keeps the contacts and deals, unlinked', async ({ page }) => {
  const org = (await api('/organizations?search=Northgate Logistics')).items[0];
  const detail = await api(`/organizations/${org.id}`);
  const contacts = (await api(`/organizations/${org.id}/contacts`)).items;
  const deals = (await api(`/organizations/${org.id}/deals`)).items;
  expect(detail.contact_count).toBeGreaterThan(0);

  await page.goto('/organizations?q=Northgate');
  await row(page, 'Organizations', 'Northgate Logistics').getByRole('button', { name: 'Delete Northgate Logistics' }).click();
  const confirm = page.getByRole('alertdialog');
  // The sample data depends on the date, and on some dates Northgate has just one deal.
  const counted = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
  await expect(confirm).toContainText(
    `Delete Northgate Logistics? Its ${counted(detail.contact_count, 'contact')} will have no organization, and its ${counted(detail.deal_count, 'deal')} will show No organization. This can't be undone.`,
  );
  await expectAccessible(page, '.modal');
  await confirm.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Organizations', 'Northgate Logistics')).toBeVisible();

  await row(page, 'Organizations', 'Northgate Logistics').getByRole('button', { name: 'Delete Northgate Logistics' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expectToast(page, 'Deleted Northgate Logistics.');
  for (const c of contacts) expect((await api(`/contacts/${c.id}`)).organization_id).toBeNull();
  for (const d of deals) expect((await api(`/deals/${d.id}`)).organization_name).toBeNull();
});

test('a duplicate name shows its message next to the field and keeps what was typed', async ({ page, browserConsole }) => {
  browserConsole.allowRefusal(422);
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('bluewater shipping');
  await dialog.getByRole('button', { name: 'Add organization' }).click();
  await expect(dialog.getByText('An organization called bluewater shipping already exists.')).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveValue('bluewater shipping');
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
