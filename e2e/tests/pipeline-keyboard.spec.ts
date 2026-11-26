import { api, resetData } from '../support/data';
import { expect, test } from '../support/checks';
import { cardById, cardIn, column } from '../support/drag';

test.beforeEach(() => resetData());

function liveRegion(page: import('@playwright/test').Page) {
  return page.locator('[id^="DndLiveRegion"]');
}

test('move a card with the keyboard alone, hearing where it is at each step (PIPE-4)', async ({ page }) => {
  const pipeline = await api('/pipeline');
  const news = pipeline.items.filter((c: any) => c.stage === 'new');
  const deal = news[0];
  await page.goto('/pipeline');
  // Tab to the card from the column's add button.
  await page.getByRole('button', { name: 'Add a deal at New' }).focus();
  await page.keyboard.press('Tab');
  await expect(cardById(page, deal.id)).toBeFocused();

  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toHaveText(`Picked up ${deal.name}. New, position 1 of ${news.length}.`);
  await page.keyboard.press('ArrowDown');
  await expect(liveRegion(page)).toHaveText(`${deal.name}: New, position 2 of ${news.length}.`);
  await page.keyboard.press('ArrowRight');
  await expect(liveRegion(page)).toContainText(`${deal.name}: Qualified, position`);
  await page.keyboard.press('Space');
  await expect(liveRegion(page)).toContainText(`Dropped ${deal.name} in Qualified, position`);

  await expect(column(page, 'qualified').locator(`article[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect(cardById(page, deal.id)).toBeFocused();
  await expect.poll(async () => (await api(`/deals/${deal.id}`)).stage).toBe('qualified');
  await page.reload();
  await expect(column(page, 'qualified').locator(`article[data-deal-id="${deal.id}"]`)).toBeVisible();
});

test('move a card within its column with the keyboard, and it stays after a refresh', async ({ page }) => {
  const pipeline = await api('/pipeline');
  const proposals = pipeline.items.filter((c: any) => c.stage === 'proposal');
  const deal = proposals[0];
  await page.goto('/pipeline');
  await cardById(page, deal.id).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(liveRegion(page)).toHaveText(`${deal.name}: Proposal, position 3 of ${proposals.length}.`);
  await page.keyboard.press('Space');
  await expect(cardIn(page, 'proposal', 2)).toHaveAttribute('data-deal-id', String(deal.id));
  await expect.poll(async () => (await api('/pipeline')).items.filter((c: any) => c.stage === 'proposal')[2].id).toBe(deal.id);
  await page.reload();
  await expect(cardIn(page, 'proposal', 2)).toHaveAttribute('data-deal-id', String(deal.id));
});

test('Escape cancels a move', async ({ page }) => {
  const pipeline = await api('/pipeline');
  const deal = pipeline.items.find((c: any) => c.stage === 'qualified');
  await page.goto('/pipeline');
  await cardById(page, deal.id).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(liveRegion(page)).toContainText(`Moving ${deal.name} was cancelled. It's back in Qualified`);
  await expect(column(page, 'qualified').locator(`article[data-deal-id="${deal.id}"]`)).toBeVisible();
  await page.waitForTimeout(300);
  expect((await api(`/deals/${deal.id}`)).stage).toBe('qualified');
});

test('Enter opens the deal', async ({ page }) => {
  const pipeline = await api('/pipeline');
  const deal = pipeline.items.find((c: any) => c.stage === 'negotiation');
  await page.goto('/pipeline');
  await cardById(page, deal.id).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});
