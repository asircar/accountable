// Small helpers for finding things on screen the way a person would.

import { expect, type Page } from '@playwright/test';

export function table(page: Page, name: string) {
  return page.getByRole('table', { name });
}

/** The row whose name link has this text. */
export function row(page: Page, tableName: string, name: string) {
  return table(page, tableName).getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) });
}

export async function search(page: Page, label: string, text: string) {
  const box = page.getByRole('searchbox', { name: label });
  await box.fill(text);
  await expect(page).toHaveURL(new RegExp(`[?&]q=${encodeURIComponent(text).replace(/%20/g, '\\+')}`));
}

export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.getByTestId('toast').filter({ hasText: text }).last()).toBeVisible();
}

/** Picks an option in a React Aria combo box by typing part of it. */
export async function pick(page: Page, label: string | RegExp, typed: string, option: string | RegExp) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('combobox', { name: label }).fill(typed);
  await page.getByRole('option', { name: option }).first().click();
}

export async function chooseSelect(page: Page, label: string, option: string) {
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(`${label}$`) }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}
