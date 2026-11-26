import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { cardById, cardIn, drag } from '../support/drag';
import { expectToast } from '../support/ui';

test.beforeEach(() => resetData());

const money = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: cents % 100 ? 2 : 0, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

test('the figures match the API (DASH-1, DASH-4, DASH-5, criterion 6)', async ({ page }) => {
  const data = await api('/dashboard');
  const h = data.headline;
  await page.goto('/');
  await expect(page.getByTestId('revenue-this-month')).toHaveText(money(h.revenue_this_month_cents));
  await expect(page.getByTestId('deals-won-this-month')).toContainText(String(h.deals_won_this_month));
  await expect(page.getByTestId('deals-won-this-month')).toContainText(`${h.deals_won_last_month} in`);
  await expect(page.getByTestId('open-pipeline')).toContainText(money(h.open_pipeline_cents));
  await expect(page.getByTestId('open-pipeline')).toContainText(`${h.open_deal_count} deals`);
  await expect(page.getByTestId('expected-revenue')).toHaveText(money(h.expected_cents));
  for (const stage of data.pipeline) {
    await expect(page.getByTestId(`stage-${stage.stage}`)).toContainText(money(stage.value_cents));
    await expect(page.getByTestId(`stage-${stage.stage}`)).toContainText(`${money(stage.expected_cents)} expected`);
  }
  for (const step of data.funnel) {
    await expect(page.getByTestId(`funnel-${step.stage}`)).toContainText(money(step.value_cents));
    await expect(page.getByTestId(`funnel-${step.stage}`)).toContainText(`${step.count} deals`);
  }
  await expect(page.getByTestId('follow-up')).toHaveCount(data.follow_ups.length);
  await expect(page.getByTestId('recent-entry')).toHaveCount(10);

  // The figures match the records too, not only the API's own sums.
  const open = (await api('/pipeline')).items.filter((c: any) => !['won', 'lost'].includes(c.stage));
  expect(open.reduce((s: number, c: any) => s + c.value_cents, 0)).toBe(h.open_pipeline_cents);
  await expectAccessible(page);
});

test('the line chart, bar chart, pipeline bar and funnel are there, and the charts can be read from the keyboard', async ({ page }) => {
  const data = await api('/dashboard');
  await page.goto('/');
  await expect(page.getByRole('figure', { name: /Line chart of revenue won/ })).toBeVisible();
  await expect(page.getByRole('figure', { name: /Bar chart of deals won/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /Open pipeline by stage/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Sales funnel' }).getByRole('listitem')).toHaveCount(5);

  const line = page.getByRole('figure', { name: /Line chart of revenue won/ });
  await line.locator('[tabindex="0"]').first().focus();
  // The arrow keys step through the months, showing each one's figures.
  await page.keyboard.press('ArrowRight');
  await expect(line.locator('.chart-tip')).toContainText(money(data.months[1].revenue_cents));
  await page.keyboard.press('ArrowLeft');
  await expect(line.locator('.chart-tip')).toContainText(money(data.months[0].revenue_cents));

  const bars = page.getByRole('figure', { name: /Bar chart of deals won/ });
  await bars.locator('[tabindex="0"]').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(bars.locator('.chart-tip')).toContainText('won');
});

test('a follow-up marked done leaves the list (DASH-6)', async ({ page }) => {
  const data = await api('/dashboard');
  const first = data.follow_ups[0];
  await page.goto('/');
  await page.getByRole('button', { name: `Mark done: ${first.description}` }).first().click();
  await expectToast(page, `Marked done: ${first.description}`);
  await expect(page.getByTestId('follow-up')).toHaveCount(data.follow_ups.length - 1);
  const after = await api('/dashboard');
  expect(after.follow_ups.map((f: any) => f.id)).not.toContain(first.id);
});

test('a deal won on the board raises revenue and deals won (DASH-8)', async ({ page }) => {
  const before = (await api('/dashboard')).headline;
  const deal = (await api('/pipeline')).items.find((c: any) => c.stage === 'negotiation');
  await page.goto('/pipeline');
  const target = cardIn(page, 'won', 0);
  await drag(page, cardById(page, deal.id), target, 'above');
  await expect.poll(async () => (await api(`/deals/${deal.id}`)).stage).toBe('won');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByTestId('revenue-this-month')).toHaveText(money(before.revenue_this_month_cents + deal.value_cents));
  await expect(page.getByTestId('deals-won-this-month')).toContainText(String(before.deals_won_this_month + 1));
});

test('a follow-up logged for tomorrow appears (DASH-8)', async ({ page }) => {
  const contact = (await api('/contacts?status=customer')).items[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const iso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  await api('/activities', {
    method: 'POST',
    body: { kind: 'call', contact_id: contact.id, description: 'Call back about the renewal date', follow_up_date: iso },
  });
  await page.goto('/');
  const item = page.getByTestId('follow-up').filter({ hasText: 'Call back about the renewal date' });
  await expect(item).toBeVisible();
  await expect(item.getByRole('link', { name: contact.name })).toHaveAttribute('href', `/contacts/${contact.id}`);
});

test("each figure's link goes to its screen", async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Open pipeline/ }).first().click();
  await expect(page).toHaveURL('/pipeline');
  await page.goBack();
  await page.getByRole('link', { name: 'Open the board' }).click();
  await expect(page).toHaveURL('/pipeline');
  await page.goBack();
  await page.getByRole('link', { name: /Deals won this month/ }).click();
  await expect(page).toHaveURL(/\/deals\?sort=close_date&dir=desc/);
  await page.goBack();
  const entry = page.getByTestId('recent-entry').first();
  await entry.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/(deals|contacts)\/\d+$/);
});
