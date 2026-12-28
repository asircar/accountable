import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeDashboard } from './records';
import { fakeApi, renderAt } from './render';

describe('the app', () => {
  it('starts at the dashboard, in the page that index.html gives it', async () => {
    fakeApi({ 'GET /api/dashboard': makeDashboard() });
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    await act(() => import('../src/main'));
    expect(await within(root).findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(within(root).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    root.remove();
  });
});

describe('the sidebar', () => {
  it('goes to each section and marks the one that is open', async () => {
    fakeApi({ 'GET /api/dashboard': makeDashboard() });
    const { router } = renderAt('/organizations/1');
    const sections = within(screen.getByRole('navigation', { name: 'Sections' }));
    expect(sections.getByRole('link', { name: 'Organizations' })).toHaveAttribute('aria-current', 'page');
    expect(sections.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
    for (const [name, path] of [
      ['Contacts', '/contacts'],
      ['Deals', '/deals'],
      ['Pipeline', '/pipeline'],
      ['Dashboard', '/'],
    ]) {
      await userEvent.click(sections.getByRole('link', { name }));
      expect(router.state.location.pathname).toBe(path);
      expect(sections.getByRole('link', { current: 'page' })).toHaveTextContent(name);
    }
  });

  it('can be skipped with the keyboard', async () => {
    fakeApi({});
    renderAt('/contacts');
    await userEvent.tab();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });
});

describe('an address with nothing at it', () => {
  it('says so, with a way back', async () => {
    fakeApi({ 'GET /api/dashboard': makeDashboard() });
    const { router } = renderAt('/invoices');
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: 'Go to the dashboard' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it.each([
    { address: '/organizations/404', noun: 'organization', all: 'organizations' },
    { address: '/contacts/404', noun: 'contact', all: 'contacts' },
    { address: '/deals/404', noun: 'deal', all: 'deals' },
  ])("says when a $noun doesn't exist, with a way to the rest", async ({ address, noun, all }) => {
    fakeApi({});
    const { router } = renderAt(address);
    expect(screen.getByRole('heading', { level: 1, name: `Loading the ${noun}…` })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 1, name: `This ${noun} doesn't exist` })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('link', { name: `Go to all ${all}` }));
    expect(router.state.location.pathname).toBe(`/${all}`);
  });

  it("says when a record couldn't be loaded, which isn't the same as not existing", async () => {
    fakeApi({ 'GET /api/deals/9': () => ({ status: 500 }) });
    renderAt('/deals/9');
    expect(await screen.findByRole('heading', { level: 1, name: "The deal couldn't be loaded" })).toBeInTheDocument();
    expect(screen.getByText(/Check that npm run dev is still running/)).toBeInTheDocument();
  });
});
