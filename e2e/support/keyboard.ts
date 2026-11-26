import { expect, type Locator, type Page } from '@playwright/test';

/** Presses Tab until the locator has focus, which proves it can be reached with the keyboard. */
export async function tabTo(page: Page, target: Locator, { max = 80, shift = false } = {}) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press(shift ? 'Shift+Tab' : 'Tab');
  }
  await expect(target, 'reached with Tab').toBeFocused();
}

/** The focused element shows a visible focus ring. */
export async function expectFocusRing(page: Page) {
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el) return null;
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(ring?.style).not.toBe('none');
  expect(ring?.width ?? 0).toBeGreaterThanOrEqual(2);
}
