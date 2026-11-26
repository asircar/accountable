import { api, resetData } from '../support/data';
import { expect, expectAccessible, test } from '../support/checks';
import { chooseSelect, expectToast } from '../support/ui';

test.beforeEach(() => resetData());

async function dealWithContact() {
  const deal = (await api('/deals?sort=stage&page_size=100')).items.find((d: any) => d.main_contact_id && d.stage === 'qualified');
  return { deal, contact: await api(`/contacts/${deal.main_contact_id}`) };
}

function entries(page: import('@playwright/test').Page) {
  return page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem');
}

async function log(page: import('@playwright/test').Page, kind: 'Note' | 'Call' | 'Email', text: string, followUp?: string) {
  const form = page.getByRole('form', { name: 'Log an activity' });
  await form.getByRole('radio', { name: kind }).click({ force: true });
  await form.getByRole('textbox', { name: 'What happened, or what needs doing' }).fill(text);
  if (followUp) {
    const [month, day, year] = followUp.split('/');
    const group = form.getByRole('group', { name: /Follow up by/ });
    await group.getByRole('spinbutton', { name: /month/ }).click();
    await page.keyboard.type(month + day + year);
  }
  await form.getByRole('button', { name: 'Log activity' }).click();
  await expectToast(page, 'Activity logged.');
  await expect(entries(page).first()).toContainText(text);
}

test('log a note, a call and an email, each newest first, on a contact and on a deal', async ({ page }) => {
  const { deal, contact } = await dealWithContact();
  await page.goto(`/contacts/${contact.id}`);
  await log(page, 'Note', 'Prefers email to calls.');
  await log(page, 'Call', 'Called about the pilot.', '12/02/2026');
  await log(page, 'Email', 'Sent the case study.');
  await expect(entries(page).nth(0)).toContainText('Email');
  await expect(entries(page).nth(1)).toContainText('Call');
  await expect(entries(page).nth(1)).toContainText('Follow up by Dec 2, 2026');
  await expect(entries(page).nth(2)).toContainText('Note');
  await expectAccessible(page);

  await page.goto(`/deals/${deal.id}`);
  await log(page, 'Call', 'Talked through the contract.');
  // The deal's activity appears on its main contact's timeline, labelled (ACT-4).
  await page.goto(`/contacts/${contact.id}`);
  const fromDeal = entries(page).filter({ hasText: 'Talked through the contract.' });
  await expect(fromDeal).toContainText(`On deal: ${deal.name}`);
  await expect(entries(page).first()).toContainText('Talked through the contract.');
});

test('edit and delete an activity', async ({ page }) => {
  const { contact } = await dealWithContact();
  await page.goto(`/contacts/${contact.id}`);
  await log(page, 'Note', 'First draft of a note.');
  const entry = entries(page).first();
  await entry.getByRole('button', { name: 'Actions for this note' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit note' });
  await dialog.getByRole('textbox', { name: 'Description' }).fill('The final note.');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expectToast(page, 'Activity saved.');
  await expect(entries(page).first()).toContainText('The final note.');

  await entries(page).first().getByRole('button', { name: 'Actions for this note' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('alertdialog')).toContainText("Delete this note? This can't be undone.");
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expectToast(page, 'Activity deleted.');
  await expect(entries(page).filter({ hasText: 'The final note.' })).toHaveCount(0);
});

test('mark a follow-up done and not done (ACT-6)', async ({ page }) => {
  const { contact } = await dealWithContact();
  await page.goto(`/contacts/${contact.id}`);
  await log(page, 'Call', 'Call back about pricing.', '11/20/2026');
  const entry = entries(page).first();
  const box = entry.getByRole('checkbox', { name: /Follow-up done/ });
  await expect(entry).toContainText('Overdue');
  await box.click({ force: true });
  await expect(box).toBeChecked();
  await expect(entry).not.toContainText('Overdue');
  await box.click({ force: true });
  await expect(box).not.toBeChecked();
  await expect(entry).toContainText('Overdue');
});

test('stage changes appear in the timeline by themselves, with no menu (DEAL-7, ACT-3)', async ({ page }) => {
  const { deal } = await dealWithContact();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole('button', { name: 'Edit' }).click();
  await chooseSelect(page, 'Stage', 'Proposal');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expectToast(page, `Saved ${deal.name}.`);
  const first = entries(page).first();
  await expect(first).toContainText('Moved from');
  await expect(first).toContainText('Qualified');
  await expect(first).toContainText('Proposal');
  await expect(first.getByRole('button', { name: /Actions for/ })).toHaveCount(0);
  await expect(page.locator('.page-head')).toContainText('Proposal');
});

test('"Show more" loads older entries, 50 at a time', async ({ page }) => {
  const { contact } = await dealWithContact();
  for (let i = 0; i < 60; i++) {
    await api('/activities', {
      method: 'POST',
      body: { kind: 'note', contact_id: contact.id, description: `Old note ${i}`, occurred_at: `2025-0${1 + (i % 9)}-1${i % 10}T10:00:00` },
    });
  }
  const total = (await api(`/contacts/${contact.id}/timeline`)).items.length;
  expect(total).toBe(50);
  await page.goto(`/contacts/${contact.id}`);
  await expect(entries(page)).toHaveCount(50);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(entries(page).nth(50)).toBeVisible();
  expect(await entries(page).count()).toBeGreaterThan(50);
});
