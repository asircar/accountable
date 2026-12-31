import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { cardById, cardIn, column, drag } from '../support/drag';
import { chooseSelect, expectToast, row } from '../support/ui';

test.beforeEach(() => resetData());

const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100);
const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

async function board() {
  const pipeline = await api('/pipeline');
  const by = (stage: string) => pipeline.items.filter((c: any) => c.stage === stage);
  return { pipeline, by };
}

test('the board has a column per stage with its totals, and late cards say so (PIPE-1, PIPE-2, PIPE-5)', async ({ page }) => {
  const { by } = await board();
  const open = ['new', 'qualified', 'proposal', 'negotiation'].flatMap(by);
  await page.goto('/pipeline');
  await expect(page.getByTestId('board-value')).toHaveText(money(open.reduce((s: number, c: any) => s + c.value_cents, 0)));
  await expect(page.getByTestId('board-count')).toHaveText(String(open.length));
  await expect(page.getByTestId('board-late')).toHaveText(String(open.filter((c: any) => c.is_late).length));
  for (const [stage, name] of [
    ['new', 'New'],
    ['qualified', 'Qualified'],
    ['proposal', 'Proposal'],
    ['negotiation', 'Negotiation'],
    ['won', 'Won'],
    ['lost', 'Lost'],
  ]) {
    await expect(page.getByRole('heading', { level: 2, name, exact: true })).toBeVisible();
    await expect(column(page, stage).locator('[data-deal-id]')).toHaveCount(by(stage).length);
  }
  const late = open.find((c: any) => c.is_late);
  await expect(cardById(page, late.id).getByText('Late', { exact: true })).toBeVisible();
  await expectAccessible(page);
});

test('Won and Lost hold only the deals closed in the last 30 days', async ({ page }) => {
  const { pipeline, by } = await board();
  const allWon = (await api('/deals?sort=stage&page_size=100&search=')).items;
  expect(by('won').every((c: any) => c.close_date >= pipeline.closed_since)).toBe(true);
  await page.goto('/pipeline');
  await expect(column(page, 'won').locator('[data-deal-id]')).toHaveCount(by('won').length);
  expect(allWon.filter((d: any) => d.stage === 'won').length).toBeGreaterThan(by('won').length);
});

test('dragging to another column changes the stage and probability, and the Deals table shows both', async ({ page }) => {
  const { by } = await board();
  const deal = by('qualified')[0];
  await page.goto('/pipeline');
  await drag(page, cardById(page, deal.id), cardIn(page, 'negotiation', 0), 'above');
  await expect(column(page, 'negotiation').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect.poll(async () => (await api(`/deals/${deal.id}`)).stage).toBe('negotiation');
  expect((await api(`/deals/${deal.id}`)).probability).toBe(70);
  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const line = row(page, 'Deals', deal.name).first();
  await expect(line).toContainText('Negotiation');
  await expect(line).toContainText('70%');
});

test('a card dropped higher or lower in its own column stays there after a refresh (PIPE-3)', async ({ page }) => {
  const { by } = await board();
  const [first, second, third] = by('new');
  await page.goto('/pipeline');
  await drag(page, cardById(page, first.id), cardById(page, third.id), 'below');
  await expect(cardIn(page, 'new', 2)).toHaveAttribute('data-deal-id', String(first.id));
  await expect.poll(async () => (await api('/pipeline')).items.filter((c: any) => c.stage === 'new')[2].id).toBe(first.id);
  await page.reload();
  await expect(cardIn(page, 'new', 0)).toHaveAttribute('data-deal-id', String(second.id));
  await expect(cardIn(page, 'new', 2)).toHaveAttribute('data-deal-id', String(first.id));

  await drag(page, cardById(page, first.id), cardById(page, second.id), 'above');
  await expect(cardIn(page, 'new', 0)).toHaveAttribute('data-deal-id', String(first.id));
  await expect.poll(async () => (await api('/pipeline')).items.filter((c: any) => c.stage === 'new')[0].id).toBe(first.id);
  await page.reload();
  await expect(cardIn(page, 'new', 0)).toHaveAttribute('data-deal-id', String(first.id));
});

test('the totals change as soon as a card is dropped, before the server replies (PIPE-5)', async ({ page }) => {
  const { by } = await board();
  const deal = by('new')[0];
  const newTotal = by('new').reduce((s: number, c: any) => s + c.value_cents, 0);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/deals/*/move', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/pipeline');
  const newColumn = page.locator('section.column[data-stage="new"]');
  await expect(newColumn.locator('.col-figs b')).toHaveText(money(newTotal));
  await drag(page, cardById(page, deal.id), cardIn(page, 'proposal', 0), 'above');
  // The server hasn't replied yet.
  await expect(newColumn.locator('.col-figs b')).toHaveText(money(newTotal - deal.value_cents));
  await expect(newColumn.locator('.count')).toHaveText(String(by('new').length - 1));
  expect((await api(`/deals/${deal.id}`)).stage).toBe('new');
  release();
  await expect.poll(async () => (await api(`/deals/${deal.id}`)).stage).toBe('proposal');
});

test('a move that fails puts the card back and says so (PIPE-7)', async ({ page, browserConsole }) => {
  browserConsole.allowRefusal(500);
  const { by } = await board();
  const deal = by('proposal')[0];
  await page.route('**/api/deals/*/move', (route) => route.fulfill({ status: 500, body: '{}', contentType: 'application/json' }));
  await page.goto('/pipeline');
  await drag(page, cardById(page, deal.id), cardIn(page, 'negotiation', 0), 'above');
  await expectToast(page, `${deal.name} couldn't be moved, so it went back.`);
  await expect(column(page, 'proposal').locator(`[data-deal-id="${deal.id}"]`)).toBeVisible();
  expect((await api(`/deals/${deal.id}`)).stage).toBe('proposal');
});

test('dropping in Won closes the deal today and makes its main contact a customer (DEAL-5, DEAL-6, PIPE-8)', async ({ page }) => {
  const { by } = await board();
  const deal = by('negotiation').find((c: any) => c.main_contact_id);
  await api(`/contacts/${deal.main_contact_id}`, { method: 'PATCH', body: { status: 'qualified' } });
  await page.goto('/pipeline');
  const target = (await column(page, 'won').locator('[data-deal-id]').count()) > 0 ? cardIn(page, 'won', 0) : column(page, 'won');
  await drag(page, cardById(page, deal.id), target, 'above');
  await expectToast(page, `${deal.name} won. ${deal.main_contact_name} is now a customer.`);
  const won = cardById(page, deal.id);
  await expect(won).toContainText(today());
  await expect(won).toContainText('100%');
  const saved = await api(`/deals/${deal.id}`);
  expect([saved.stage, saved.probability]).toEqual(['won', 100]);
  expect((await api(`/contacts/${deal.main_contact_id}`)).status).toBe('customer');
});

test('a deal added in a column starts at that stage, at the top (PIPE-6)', async ({ page }) => {
  await page.goto('/pipeline');
  await page.getByRole('button', { name: 'Add a deal at Proposal' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add deal' });
  await expect(dialog.getByRole('button', { name: /Stage$/ })).toContainText('Proposal');
  await expect(dialog.getByRole('textbox', { name: /Probability/ })).toHaveValue('40');
  await dialog.getByRole('textbox', { name: 'Name' }).fill('Atlas quality dashboards');
  await dialog.getByRole('combobox', { name: 'Organization' }).fill('atlas');
  await page.getByRole('option', { name: /Atlas Precision Parts/ }).click();
  await dialog.getByRole('textbox', { name: 'Value' }).fill('27500');
  await dialog.getByRole('button', { name: 'Add deal' }).click();
  await expectToast(page, 'Added Atlas quality dashboards.');
  await expect(cardIn(page, 'proposal', 0)).toContainText('Atlas quality dashboards');
  await expect(cardIn(page, 'proposal', 0)).toContainText('$27,500');
});

test('clicking a card opens its deal (PIPE-2)', async ({ page }) => {
  const { by } = await board();
  const deal = by('qualified')[0];
  await page.goto('/pipeline');
  await cardById(page, deal.id).click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await expect(page.getByRole('heading', { level: 1, name: deal.name })).toBeVisible();
});

test('editing a stage on the deal page moves its card too', async ({ page }) => {
  const { by } = await board();
  const deal = by('new')[0];
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  await chooseSelect(page, 'Stage', 'Negotiation');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expectToast(page, `Saved ${deal.name}.`);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Pipeline' }).click();
  await expect(cardIn(page, 'negotiation', 0)).toHaveAttribute('data-deal-id', String(deal.id));
});
