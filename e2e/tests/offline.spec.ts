import { api } from '../support/data';
import { expect, test } from '../support/checks';

test('every screen works with nothing reachable beyond this computer, with the brand fonts (GEN-12)', async ({ page, context }) => {
  const outside: string[] = [];
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname;
    if (host === 'localhost' || host === '127.0.0.1') return route.continue();
    outside.push(route.request().url());
    return route.abort('internetdisconnected');
  });
  const org = (await api('/organizations')).items[0];
  const deal = (await api('/deals?sort=stage')).items[0];
  for (const screen of ['/', '/organizations', `/organizations/${org.id}`, '/contacts', '/deals', `/deals/${deal.id}`, '/pipeline']) {
    await page.goto(screen);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        sans: document.fonts.check('600 16px "Instrument Sans"') && document.fonts.check('400 16px "Instrument Sans"'),
        mono: document.fonts.check('400 16px "JetBrains Mono"'),
        loaded: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')),
      };
    });
    expect(fonts.sans, `Instrument Sans on ${screen}`).toBe(true);
    expect(fonts.mono, `JetBrains Mono on ${screen}`).toBe(true);
    expect(fonts.loaded).toContain('Instrument Sans');
    expect(fonts.loaded).toContain('JetBrains Mono');
  }
  expect(outside, 'requests beyond this computer').toEqual([]);
});
