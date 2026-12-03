import { expect, test } from '@playwright/test';
import { OWNER, STAFF, login, gotoLoaded, isApiGet } from './helpers';

const uniq = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

test('owner creates a menu item', async ({ page }) => {
	await login(page, OWNER);

	const loaded = page.waitForResponse((r) => isApiGet(r, '/api/menus'));
	await page.getByRole('link', { name: 'Menu', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Menu', level: 1 })).toBeVisible();
	await loaded;

	const name = `E2E Item ${uniq()}`;
	await page.getByRole('button', { name: 'Add item' }).click();
	await expect(page.getByPlaceholder('e.g. Iced Coffee')).toBeVisible();
	await page.getByPlaceholder('e.g. Iced Coffee').fill(name);
	await page.getByPlaceholder('50.00').first().fill('45');
	await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();

	await expect(page.getByText(name)).toBeVisible();
});

// The editor's Active switch is applied on save (the create/update body has
// no `active` field; the page follows up with /toggle). Cleans up after itself.
test('menu editor: Active switch is saved, name validated inline, delete confirm', async ({
	page
}) => {
	await login(page, OWNER);
	await gotoLoaded(page, '/menu', '/api/menus');
	const sheet = page.getByRole('dialog');

	await page.getByRole('button', { name: 'Add item' }).click();
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(sheet.getByText('Name is required')).toBeVisible();

	const name = `E2E Off ${uniq()}`;
	await page.getByPlaceholder('e.g. Iced Coffee').fill(name);
	await page.getByPlaceholder('50.00').first().fill('40');
	await sheet.getByRole('switch', { name: 'Active' }).click();
	await expect(sheet.getByRole('switch', { name: 'Active' })).toHaveAttribute(
		'aria-checked',
		'false'
	);
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);

	// New item saved as Off shows Off in the list…
	const pill = page.getByRole('button', { name: `${name} available`, exact: true });
	await expect(pill).toHaveAttribute('aria-pressed', 'false');
	// …and the server agrees after a reload.
	await gotoLoaded(page, '/menu', '/api/menus');
	await expect(pill).toHaveAttribute('aria-pressed', 'false');

	// Turning it back on from the editor also persists.
	await page.getByText(name).click();
	await sheet.getByRole('switch', { name: 'Active' }).click();
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('dialog')).toHaveCount(0);
	await expect(pill).toHaveAttribute('aria-pressed', 'true');

	await page.getByText(name).click();
	await sheet.getByRole('button', { name: 'Delete item' }).click();
	const prompt = page.getByRole('alertdialog');
	await expect(prompt.getByText('Delete this item?')).toBeVisible();
	await prompt.getByRole('button', { name: 'Delete', exact: true }).click();
	await expect(page.getByText(name)).toHaveCount(0);
});

test('staff sees the menu read-only', async ({ page }) => {
	test.skip(!STAFF, 'set E2E_STAFF_USER / E2E_STAFF_PASS to run');
	await login(page, STAFF!);
	await gotoLoaded(page, '/menu', '/api/menus');
	await expect(page.getByText('Owner only.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Add item' })).toBeDisabled();
	// Open whichever item is listed first (row buttons live inside <main> sections).
	await page.locator('main section [role="button"]').first().click();
	const sheet = page.getByRole('dialog');
	await expect(sheet.getByRole('heading', { name: 'Item' })).toBeVisible();
	await expect(page.getByPlaceholder('e.g. Iced Coffee')).toBeDisabled();
	await expect(sheet.getByRole('button', { name: 'Save' })).toHaveCount(0);
});
