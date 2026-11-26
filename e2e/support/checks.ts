import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

export interface BrowserConsole {
  errors: string[];
  /**
   * Chrome logs every refused request, such as the 422 the API sends when a save
   * breaks a rule, as a console error it calls "Failed to load resource". That's
   * the browser reporting an expected reply, not an error in the app. A test that
   * makes the app refuse something on purpose says which status it expects, and
   * only that message is let through.
   */
  allowRefusal: (status: number) => void;
}

/**
 * The test function every spec uses. It fails a test on any browser console
 * error or uncaught exception, so a screen that looks fine but logs errors
 * still fails (criterion 10).
 */
export const test = base.extend<{ browserConsole: BrowserConsole }>({
  browserConsole: [
    async ({ page }, use) => {
      const errors: string[] = [];
      const allowed = new Set<number>();
      page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const refusal = /^Failed to load resource: the server responded with a status of (\d{3})/.exec(message.text());
        if (refusal && allowed.has(Number(refusal[1]))) return;
        errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await use({ errors, allowRefusal: (status) => allowed.add(status) });
      expect(errors, 'browser console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Runs axe-core on the page as it is now, and fails on any WCAG A or AA problem. */
export async function expectAccessible(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
  if (include) builder = builder.include(include);
  const results = await builder.analyze();
  const problems = results.violations.map(
    (v) => `${v.id}: ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`,
  );
  expect(problems, 'accessibility problems').toEqual([]);
}
