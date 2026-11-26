// Mouse drags on the pipeline board. dnd-kit waits until the pointer has moved a
// few pixels before a drag starts, so the mouse moves in small steps, and the
// drop waits until the board shows where the card will land (plan, risk 6).

import { expect, type Locator, type Page } from '@playwright/test';

export function column(page: Page, stage: string) {
  return page.getByTestId(`cards-${stage}`);
}

export function cardIn(page: Page, stage: string, index: number) {
  return column(page, stage).locator('article').nth(index);
}

export function cardById(page: Page, id: number) {
  return page.locator(`article[data-deal-id="${id}"]`);
}

/** Drags a card onto a target: above or below another card, or into a column. */
export async function drag(page: Page, card: Locator, target: Locator, where: 'above' | 'below' | 'into' = 'above') {
  await card.scrollIntoViewIfNeeded();
  const from = (await card.boundingBox())!;
  const startX = from.x + from.width / 2;
  const startY = from.y + 16;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 4, startY + 4, { steps: 2 });
  await page.mouse.move(startX + 10, startY + 10, { steps: 2 });
  await expect(page.locator('.card.dragging')).toBeVisible();
  const to = (await target.boundingBox())!;
  const endX = to.x + to.width / 2;
  // 'below' aims at the middle of the card, as a person would: within a column,
  // dropping on a card further down puts the moving card in its place, below the
  // cards it passed. Near the bottom edge, the gap before the next card is too close.
  const endY = where === 'into' ? to.y + 20 : where === 'above' ? to.y + 6 : to.y + to.height / 2;
  await page.mouse.move(endX, endY, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.move(endX, endY + (where === 'below' ? 2 : -2), { steps: 2 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect(page.locator('.card.dragging')).toHaveCount(0);
}
