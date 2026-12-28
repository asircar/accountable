import { api, npmRun, resetData, startApp, stopApp, testDatabase } from '../support/data';
import { expect, test } from '../support/checks';
import { SECOND_BACKEND_PORT, SECOND_FRONTEND_PORT } from '../support/ports';
import { expectToast, row, search } from '../support/ui';

test.beforeEach(() => resetData());

async function addOrganization(page: import('@playwright/test').Page, name: string) {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click();
  await expectToast(page, `Added ${name}.`);
}

test('a change survives a refresh (GEN-4)', async ({ page }) => {
  await addOrganization(page, 'Kept After Refresh Inc');
  await search(page, 'Search organizations', 'kept after');
  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search organizations' })).toHaveValue('kept after');
  await expect(row(page, 'Organizations', 'Kept After Refresh Inc')).toBeVisible();
});

test('a second start of the app on the same database shows the change and keeps it (GEN-4, GEN-5)', async ({ page }) => {
  test.setTimeout(150_000);
  await addOrganization(page, 'Survives A Restart Ltd');
  const second = await startApp(
    {
      ACCOUNTABLE_DATABASE: testDatabase(),
      ACCOUNTABLE_BACKEND_PORT: String(SECOND_BACKEND_PORT),
      ACCOUNTABLE_FRONTEND_PORT: String(SECOND_FRONTEND_PORT),
    },
    `http://127.0.0.1:${SECOND_FRONTEND_PORT}/`,
  );
  try {
    await page.goto(`http://localhost:${SECOND_FRONTEND_PORT}/organizations?q=survives`);
    await expect(row(page, 'Organizations', 'Survives A Restart Ltd')).toBeVisible();
    await page.goto(`http://localhost:${SECOND_FRONTEND_PORT}/organizations`);
    await expect(page.getByText('1–25 of 41')).toBeVisible();
  } finally {
    await stopApp(second);
  }
});

test('npm run seed brings back the sample data (GEN-6)', async ({ page }) => {
  await addOrganization(page, 'Gone After Reset Co');
  const output = npmRun('seed');
  expect(output).toContain('Loaded the sample data');
  expect((await api('/organizations')).total).toBe(40);
  await page.goto('/organizations?q=gone after');
  await expect(page.getByText('No organizations match "gone after".')).toBeVisible();
});

test('Back returns to the same table view (TAB-5)', async ({ page }) => {
  await page.goto('/contacts');
  await search(page, 'Search contacts', 'a');
  await page.getByRole('columnheader', { name: /^Organization/ }).getByRole('button').click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText(/^26–50 of/)).toBeVisible();
  // The table keeps the last page's rows until the new ones arrive (spec 2.10), so this waits for the right row.
  const { name } = (await api('/contacts?search=a&sort=organization&dir=asc&page=2')).items[0];
  const firstRow = page.getByRole('table', { name: 'Contacts' }).getByRole('row').nth(1);
  await expect(firstRow).toContainText(name);
  await firstRow.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/q=a/);
  await expect(page).toHaveURL(/sort=organization/);
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole('searchbox', { name: 'Search contacts' })).toHaveValue('a');
  await expect(firstRow).toContainText(name);
});
