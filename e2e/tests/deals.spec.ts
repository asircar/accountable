import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { chooseSelect, expectToast, pick, row, search, table } from '../support/ui';

test.beforeEach(() => resetData());

test('the table has its columns and opens on open deals first', async ({ page }) => {
  await page.goto('/deals');
  const deals = table(page, 'Deals');
  for (const heading of ['Name', 'Organization', 'Main contact', 'Stage', 'Value', 'Probability', 'Close date']) {
    await expect(deals.getByRole('columnheader', { name: new RegExp(`^${heading}`) })).toBeVisible();
  }
  await expect(deals.getByRole('row').nth(1)).toContainText('New');
  await expectAccessible(page);
});

test('adding a deal asks for an organization and offers only its contacts', async ({ page }) => {
  const org = (await api('/organizations?search=Cobalt Insurance')).items[0];
  const people = (await api(`/organizations/${org.id}/contacts?page_size=100`)).items.map((c: any) => c.name).sort();

  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Cobalt fraud alerts');
  await dialog.getByRole('textbox', { name: 'Value' }).fill('36,000');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expect(dialog.getByText('Choose an organization.')).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: /Main contact/ })).toBeDisabled();

  await pick(page, 'Organization', 'cobalt', /Cobalt Insurance/);
  await dialog.getByRole('button', { name: 'Show contacts' }).click();
  const offered = (await page.getByRole('listbox').getByRole('option').allTextContents()).map((t) => t.trim());
  expect(offered.map((t) => people.find((p: string) => t.startsWith(p))).sort()).toEqual(people);
  await page.getByRole('option').first().click();

  await chooseSelect(page, 'Stage', 'Proposal');
  await expect(dialog.getByRole('textbox', { name: /Probability/ })).toHaveValue('40');
  await expectAccessible(page, '.modal');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expectToast(page, 'Added Cobalt fraud alerts.');

  await search(page, 'Search deals', 'fraud alerts');
  const added = row(page, 'Deals', 'Cobalt fraud alerts');
  await expect(added).toContainText('Proposal');
  await expect(added).toContainText('$36,000');
  await expect(added).toContainText('40%');
});

test('late deals are marked Late in the table (DEAL-8, DEALS-1)', async ({ page }) => {
  const all = (await api('/deals?page_size=100&sort=close_date')).items;
  const late = all.find((d: any) => d.is_late);
  const onTime = all.find((d: any) => !d.is_late && d.stage !== 'won' && d.stage !== 'lost');
  await page.goto(`/deals?q=${encodeURIComponent(late.name)}`);
  await expect(row(page, 'Deals', late.name).first().getByText('Late', { exact: true })).toBeVisible();
  await page.goto(`/deals?q=${encodeURIComponent(onTime.name)}`);
  await expect(row(page, 'Deals', onTime.name).first().getByText('Late', { exact: true })).toHaveCount(0);
});

test('set the probability by hand, then delete the deal', async ({ page }) => {
  const deal = (await api('/deals?sort=stage')).items.find((d: any) => d.stage === 'qualified' && d.organization_id);
  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const line = row(page, 'Deals', deal.name).first();
  await line.getByRole('button', { name: `Edit ${deal.name}` }).click();
  const dialog = page.getByRole('dialog', { name: `Edit ${deal.name}` });
  await dialog.getByRole('textbox', { name: /Probability/ }).fill('55');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectToast(page, `Saved ${deal.name}.`);
  await expect(line).toContainText('55%');
  expect((await api(`/deals/${deal.id}`)).probability).toBe(55);

  const detail = await api(`/deals/${deal.id}`);
  await line.getByRole('button', { name: `Delete ${deal.name}` }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText(
    detail.activity_count
      ? `Delete ${deal.name}? Its ${detail.activity_count} ${detail.activity_count === 1 ? 'activity' : 'activities'}, including its stage changes, will be deleted too.`
      : `Delete ${deal.name}? It has no activities.`,
  );
  await confirm.getByRole('button', { name: 'Delete' }).click();
  await expectToast(page, `Deleted ${deal.name}.`);
  expect((await fetch(`http://127.0.0.1:8010/api/deals/${deal.id}`)).status).toBe(404);
});
