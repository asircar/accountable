import { api, resetData } from '../support/data';
import { expect, test } from '../support/checks';

const LIMIT_MS = 1000;

test.describe.configure({ mode: 'serial' });
// Playwright's trace takes a snapshot of the page at every step, which is slow with
// 500 cards on the board. A real browser does nothing of the kind, so it's off here.
test.use({ trace: 'off' });

/** True in the page once a table with this caption shows at least `rows` rows. */
const TABLE_READY = ({ caption, rows }: { caption: string; rows: number }) =>
  [...document.querySelectorAll('table')].some(
    (t) => t.querySelector('caption')?.textContent === caption && t.querySelectorAll('tbody tr.clickable').length >= rows,
  );

test('with the large data set, every screen opens in under a second (GEN-7, concerns 6 and 7)', async ({ page }) => {
  test.setTimeout(240_000);
  resetData({ large: true });
  try {
    const counts = {
      contacts: (await api('/contacts')).total,
      deals: (await api('/deals')).total,
      open: (await api('/pipeline')).items.filter((c: any) => !['won', 'lost'].includes(c.stage)).length,
    };
    expect(counts.contacts).toBeGreaterThan(4500);
    expect(counts.deals).toBe(2000);
    expect(counts.open).toBe(500);

    const busiest = (await api('/contacts?sort=name&page_size=100')).items[0];
    const org = (await api('/organizations?sort=contacts&dir=desc')).items[0];
    // A deal with something on its timeline, so the screen has something to wait for.
    const dealsByStage = (await api('/deals?sort=stage&page_size=100')).items;
    let deal = dealsByStage[0];
    for (const candidate of dealsByStage) {
      if ((await api(`/deals/${candidate.id}/timeline`)).items.length > 0) {
        deal = candidate;
        break;
      }
    }
    const nav = page.getByRole('navigation', { name: 'Sections' });

    type Ready = { fn: string | ((arg: any) => boolean); arg?: unknown };
    const dashboardReady: Ready = { fn: () => !!document.querySelector('[data-testid="revenue-this-month"]') };
    const boardReady: Ready = { fn: (n: number) => document.querySelectorAll('[data-deal-id]').length >= n, arg: counts.open };
    const tableReady = (caption: string, rows = 25): Ready => ({ fn: TABLE_READY, arg: { caption, rows } });
    const timelineReady: Ready = { fn: () => document.querySelectorAll('[aria-label="Timeline entries"] li').length > 0 };

    const screens: { path: string; link: string; ready: Ready }[] = [
      { path: '/', link: 'Dashboard', ready: dashboardReady },
      { path: '/organizations', link: 'Organizations', ready: tableReady('Organizations') },
      { path: '/contacts', link: 'Contacts', ready: tableReady('Contacts') },
      { path: '/deals', link: 'Deals', ready: tableReady('Deals') },
      { path: '/pipeline', link: 'Pipeline', ready: boardReady },
    ];
    const records: { path: string; ready: Ready }[] = [
      { path: `/organizations/${org.id}`, ready: tableReady(`Contacts at ${org.name}`, 1) },
      { path: `/contacts/${busiest.id}`, ready: timelineReady },
      { path: `/deals/${deal.id}`, ready: timelineReady },
    ];
    const waitReady = (ready: Ready) => page.waitForFunction(ready.fn as any, ready.arg, { polling: 'raf', timeout: 30_000 });

    // Warm up: the development server prepares each screen's code the first time (concern 6).
    for (const s of [...screens, ...records]) {
      await page.goto(s.path);
      await waitReady(s.ready);
    }

    // Each timing runs from the click, refresh or last key until the screen's content
    // is there, checked on every frame.
    const timings: Record<string, number> = {};
    const time = async (label: string, action: () => Promise<unknown>, ready: Ready) => {
      const start = Date.now();
      await action();
      await waitReady(ready);
      timings[label] = Date.now() - start;
    };

    await page.goto('/');
    await waitReady(dashboardReady);
    for (const s of screens) {
      await time(`open ${s.path} from the sidebar`, () => nav.getByRole('link', { name: s.link }).click(), s.ready);
      await time(`refresh ${s.path}`, () => page.reload({ waitUntil: 'commit' }), s.ready);
    }
    for (const r of records) await time(`open ${r.path}`, () => page.goto(r.path, { waitUntil: 'commit' }), r.ready);

    // A search waits for a 300 ms pause in typing before it asks (TAB-1), so this
    // counts from the last key to the matching rows, pause included.
    const matches = (await api('/contacts?search=okafor')).total;
    expect(matches).toBeGreaterThan(25);
    await page.goto('/contacts');
    await waitReady(tableReady('Contacts'));
    // Playwright can be slow to fill the box, so the clock starts when the text arrives.
    const box = page.getByRole('searchbox', { name: 'Search contacts' });
    await box.evaluate((input) => input.addEventListener('input', () => { (window as any).typedAt = Date.now(); }, { once: true }));
    await box.fill('okafor');
    await waitReady({ fn: (text: string) => document.querySelector('.pager .range')?.textContent === text, arg: `1–25 of ${matches.toLocaleString('en-US')}` });
    timings['search the contacts'] = Date.now() - (await page.evaluate(() => (window as any).typedAt));

    console.log('Screen timings (ms):', JSON.stringify(timings, null, 2));
    const slow = Object.fromEntries(Object.entries(timings).filter(([, ms]) => ms >= LIMIT_MS));
    expect(slow, `screens that took ${LIMIT_MS} ms or more`).toEqual({});
  } finally {
    resetData();
  }
});
