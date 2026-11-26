import { resetData } from '../support/data';
import { expect, test } from '../support/checks';

// Screenshots of the two screens in the chosen mockup, at its size, to compare by
// eye with docs/mockups/2-midnight-frame-dashboard.png and -pipeline.png. They
// don't compare pixels.
test.beforeAll(() => resetData());

test('the dashboard and pipeline at 1440 by 900', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByTestId('revenue-this-month')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: test.info().outputPath('dashboard.png'), fullPage: true });
  await page.screenshot({ path: 'test-results/screenshots/dashboard.png', fullPage: true });
  await page.goto('/pipeline');
  await expect(page.locator('article[data-deal-id]').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: 'test-results/screenshots/pipeline.png' });
});
