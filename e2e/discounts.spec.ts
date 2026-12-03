import { expect, test } from '@playwright/test';
import { OWNER, STAFF, login, gotoLoaded } from './helpers';

test('discount sheet: inline validation, discard guard, delete confirm', async ({ page }) => {
	await login(page, OWNER);
	await gotoLoaded(page, '/discounts', '/api/discounts');

	await page.getByRole('button', { name: 'New discount' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('heading', { name: 'New discount' })).toBeVisible();

	// Validation shows under the fields, not as a toast.
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(sheet.getByText('Name is required')).toBeVisible();
	await expect(sheet.getByText('Enter a valid amount')).toBeVisible();
	await expect(page.getByPlaceholder('e.g. Staff 10%')).toHaveAttribute('aria-invalid', 'true');

	const name = `E2E ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
	await page.getByPlaceholder('e.g. Staff 10%').fill(name);
	await sheet.getByRole('tab', { name: 'Percent (%)' }).click();
	await page.getByPlaceholder('10', { exact: true }).fill('150');
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(sheet.getByText('Percent cannot exceed 100')).toBeVisible();

	// Closing an edited sheet asks first; "Keep editing" keeps the input.
	await page.keyboard.press('Escape');
	const prompt = page.getByRole('alertdialog');
	await expect(prompt.getByText('Discard changes?')).toBeVisible();
	await prompt.getByRole('button', { name: 'Keep editing' }).click();
	await expect(prompt).toHaveCount(0);
	await expect(page.getByPlaceholder('10', { exact: true })).toHaveValue('150');

	await page.getByPlaceholder('10', { exact: true }).fill('25');
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByText(name)).toBeVisible();

	// An unedited sheet closes without a prompt.
	await page.getByText(name).click();
	await expect(sheet.getByRole('heading', { name: 'Edit discount' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(page.getByRole('alertdialog')).toHaveCount(0);

	// Delete goes through the confirm sheet (same copy as before); cleans up.
	await page.getByText(name).click();
	await sheet.getByRole('button', { name: 'Delete discount' }).click();
	await expect(prompt.getByText('Delete this discount?')).toBeVisible();
	await prompt.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(page.getByRole('status').filter({ hasText: 'Deleted' })).toBeVisible();
	await expect(page.getByText(name)).toHaveCount(0);
	// Scroll lock is released once every overlay has finished its exit animation.
	await expect.poll(() => page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('staff sees discounts read-only', async ({ page }) => {
	test.skip(!STAFF, 'set E2E_STAFF_USER / E2E_STAFF_PASS to run');
	await login(page, STAFF!);
	await gotoLoaded(page, '/discounts', '/api/discounts');
	await expect(page.getByText('Owner only.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'New discount' })).toBeDisabled();
});
