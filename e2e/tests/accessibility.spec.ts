import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { cardById, column } from '../support/drag';
import { expectFocusRing, tabTo } from '../support/keyboard';

test.beforeEach(() => resetData());

test('every screen passes the WCAG AA checks, contrast included (GEN-9)', async ({ page }) => {
  const org = (await api('/organizations')).items[0];
  const deal = (await api('/deals?sort=stage')).items.find((d: any) => d.main_contact_id);
  const screens = ['/', '/organizations', `/organizations/${org.id}`, '/contacts', `/contacts/${deal.main_contact_id}`, '/deals', `/deals/${deal.id}`, '/pipeline'];
  for (const screen of screens) {
    await page.goto(screen);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
  }
});

test('links inside a sentence stand out by more than colour, whatever the names (GEN-9)', async ({ page }) => {
  // axe-core counts a link as part of a sentence when the text around it is
  // longer than the link, as in "Email with Al Wu". The sample data only has
  // names that short on some days, so this test makes its own.
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const followUp = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  const org = await api('/organizations', {
    method: 'POST',
    body: { name: 'Ox', industry: 'Financial services and insurance', website: 'ox.io' },
  });
  const contact = await api('/contacts', {
    method: 'POST',
    body: { name: 'Al Wu', job_title: 'Vice President of Operations', organization_id: org.id },
  });
  const deal = await api('/deals', {
    method: 'POST',
    body: { name: 'Q1', organization_id: org.id, main_contact_id: contact.id, stage: 'proposal', value_cents: 1_000_000, close_date: followUp },
  });
  await api('/activities', {
    method: 'POST',
    body: { kind: 'email', contact_id: contact.id, description: 'Sent the pricing.', follow_up_date: followUp },
  });
  await api('/activities', {
    method: 'POST',
    body: { kind: 'call', deal_id: deal.id, description: 'Went through the proposal.', follow_up_date: followUp },
  });

  // axe-core catches a link beside Midnight text, as in recent activity. Beside
  // --ink-muted text the link colour is just as light, so axe takes the two for
  // the same colour and passes them, and those links are checked for their
  // underline directly.
  const screens: [string, string[]][] = [
    ['/', ['.act-title a', '.fu-on a']],
    [`/organizations/${org.id}`, ['.page-head p a']],
    [`/contacts/${contact.id}`, ['.page-head p a', '.entry-meta .on a']],
    [`/deals/${deal.id}`, ['.page-head p a']],
  ];
  for (const [screen, inText] of screens) {
    await page.goto(screen);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expectAccessible(page);
    for (const selector of inText) {
      await expect(page.locator(selector).first()).toBeVisible();
      for (const link of await page.locator(selector).all()) {
        await expect(link).toHaveCSS('text-decoration-line', 'underline');
      }
    }
  }
});

test('every dialog passes the WCAG AA checks', async ({ page }) => {
  const deal = (await api('/deals?sort=stage')).items.find((d: any) => d.main_contact_id);
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Add organization' }).click();
  await expectAccessible(page, '.modal');
  await page.keyboard.press('Escape');

  await page.goto('/contacts');
  await page.getByRole('button', { name: 'Add contact' }).click();
  await expectAccessible(page, '.modal');
  await page.getByRole('dialog').getByRole('button', { name: /Status$/ }).click();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.goto('/deals');
  await page.getByRole('button', { name: 'Add deal' }).click();
  await expectAccessible(page, '.modal');
  await page.getByRole('dialog').getByRole('button', { name: /Open the calendar/ }).click();
  await expect(page.getByRole('dialog', { name: 'Choose a date' })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog')).toContainText("can't be undone");
  await expectAccessible(page, '.modal');
  await page.keyboard.press('Escape');
  const actions = page.getByRole('button', { name: /^Actions for this/ }).first();
  await actions.click();
  await expectAccessible(page);
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await expectAccessible(page, '.modal');
});

test('dialogs keep focus inside, close with Escape and give focus back', async ({ page }) => {
  await page.goto('/organizations');
  const add = page.getByRole('button', { name: 'Add organization' });
  await tabTo(page, add);
  await expectFocusRing(page);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Add organization' });
  await expect(dialog.getByRole('textbox', { name: 'Name' })).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(add).toBeFocused();
});

test('a salesperson can do everything with the keyboard alone (GEN-9, criterion 8)', async ({ page }) => {
  test.setTimeout(120_000);
  // Add an organization.
  await page.goto('/organizations');
  await tabTo(page, page.getByRole('button', { name: 'Add organization' }));
  await page.keyboard.press('Enter');
  await page.keyboard.type('Keyboard Labs');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Software');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('toast').filter({ hasText: 'Added Keyboard Labs.' })).toBeVisible();

  // Add a contact at it, choosing the organization from the keyboard.
  await page.goto('/contacts');
  await tabTo(page, page.getByRole('button', { name: 'Add contact' }));
  await page.keyboard.press('Enter');
  await page.keyboard.type('Kim Keys');
  const contactDialog = page.getByRole('dialog', { name: 'Add contact' });
  await tabTo(page, contactDialog.getByRole('combobox', { name: /Organization/ }));
  await page.keyboard.type('keyboard');
  await expect(page.getByRole('option', { name: /Keyboard Labs/ })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(contactDialog.getByRole('combobox', { name: /Organization/ })).toHaveValue('Keyboard Labs');
  await tabTo(page, contactDialog.getByRole('button', { name: 'Add contact' }));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('toast').filter({ hasText: 'Added Kim Keys.' })).toBeVisible();

  // Add a deal, choosing its stage from the keyboard.
  await page.goto('/deals');
  await tabTo(page, page.getByRole('button', { name: 'Add deal' }));
  await page.keyboard.press('Enter');
  await page.keyboard.type('Keyboard rollout');
  const dealDialog = page.getByRole('dialog', { name: 'Add deal' });
  await tabTo(page, dealDialog.getByRole('combobox', { name: 'Organization' }));
  await page.keyboard.type('keyboard');
  await expect(page.getByRole('option', { name: /Keyboard Labs/ })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await tabTo(page, dealDialog.getByRole('button', { name: /Stage$/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listbox')).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(dealDialog.getByRole('button', { name: /Stage$/ })).toContainText('Qualified');
  await tabTo(page, dealDialog.getByRole('textbox', { name: 'Value' }));
  await page.keyboard.type('12000');
  await tabTo(page, dealDialog.getByRole('button', { name: 'Add deal' }));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('toast').filter({ hasText: 'Added Keyboard rollout.' })).toBeVisible();

  // Open it from the table and log an activity with a follow-up due today.
  const deal = (await api('/deals?search=Keyboard rollout')).items[0];
  await page.goto(`/deals?q=Keyboard rollout`);
  await tabTo(page, page.getByRole('link', { name: 'Keyboard rollout' }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  const form = page.getByRole('form', { name: 'Log an activity' });
  await tabTo(page, form.getByRole('textbox', { name: 'What happened, or what needs doing' }));
  await page.keyboard.type('Confirm the pilot team');
  await tabTo(page, form.getByRole('group', { name: /Follow up by/ }).getByRole('spinbutton', { name: /month/ }));
  const now = new Date();
  await page.keyboard.type(String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + now.getFullYear());
  await tabTo(page, form.getByRole('button', { name: 'Log activity' }));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('toast').filter({ hasText: 'Activity logged.' })).toBeVisible();

  // Move its card to Proposal on the board.
  await page.goto('/pipeline');
  await tabTo(page, cardById(page, deal.id));
  await expectFocusRing(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(column(page, 'proposal').locator(`article[data-deal-id="${deal.id}"]`)).toBeVisible();
  await expect.poll(async () => (await api(`/deals/${deal.id}`)).stage).toBe('proposal');

  // Mark the follow-up done on the dashboard.
  await page.goto('/');
  const done = page.getByRole('button', { name: 'Mark done: Confirm the pilot team' });
  await tabTo(page, done);
  await page.keyboard.press('Space');
  await expect(done).toHaveCount(0);

  // Delete the organization.
  const org = (await api('/organizations?search=Keyboard Labs')).items[0];
  await page.goto(`/organizations/${org.id}`);
  await tabTo(page, page.getByRole('button', { name: 'Delete', exact: true }));
  await page.keyboard.press('Enter');
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Delete Keyboard Labs?');
  await tabTo(page, confirm.getByRole('button', { name: 'Delete' }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/organizations');
  await expect.poll(async () => (await api('/organizations?search=Keyboard Labs')).total).toBe(0);
});
