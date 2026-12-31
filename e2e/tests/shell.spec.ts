import { resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';

test.beforeAll(() => resetData());

const SECTIONS = [
  { link: 'Dashboard', path: '/', title: 'Dashboard' },
  { link: 'Organizations', path: '/organizations', title: 'Organizations' },
  { link: 'Contacts', path: '/contacts', title: 'Contacts' },
  { link: 'Deals', path: '/deals', title: 'Deals' },
  { link: 'Pipeline', path: '/pipeline', title: 'Pipeline' },
];

test('the app opens on the dashboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('the sidebar reaches every section, each with one h1 and the section marked', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  for (const section of SECTIONS) {
    await nav.getByRole('link', { name: section.link }).click();
    await expect(page).toHaveURL(section.path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(section.title);
    await expect(nav.getByRole('link', { name: section.link })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('main')).toBeVisible();
    await expectAccessible(page);
  }
});

test('sample data shows on every screen (criterion 1)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('revenue-this-month')).not.toHaveText('$0');
  await expect(page.getByTestId('follow-up').first()).toBeVisible();
  await expect(page.getByTestId('recent-entry').first()).toBeVisible();
  for (const [path, name] of [
    ['/organizations', 'Organizations'],
    ['/contacts', 'Contacts'],
    ['/deals', 'Deals'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('table', { name }).getByRole('row').nth(25)).toBeVisible();
  }
  await page.goto('/pipeline');
  for (const stage of ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) {
    await expect(page.getByTestId(`cards-${stage}`).locator('[data-deal-id]').first()).toBeVisible();
  }
});
