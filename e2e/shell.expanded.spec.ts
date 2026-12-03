import { expect, test } from '@playwright/test';
import { OWNER, login, gotoLoaded } from './helpers';

test('expanded: side bar reaches every section and keeps the account footer in view', async ({
	page
}) => {
	await login(page, OWNER);
	const nav = page.getByRole('navigation', { name: 'Primary' });
	await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	for (const [link, heading] of [
		['Orders', 'Orders'],
		['Menu', 'Menu'],
		['Option groups', 'Option Groups'],
		['Discounts', 'Discounts'],
		['Members', 'Members'],
		['Cash drawer', 'Cash Drawer'],
		['Cashiers', 'Cashiers'],
		['Settings', 'Settings'],
		['Display images', 'Display Images'],
		['Print menu', 'Menu Generator']
	]) {
		await nav.getByRole('link', { name: link, exact: true }).click();
		await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
		await expect(nav.getByRole('link', { name: link, exact: true })).toHaveAttribute(
			'aria-current',
			'page'
		);
	}
	await expect(nav.getByRole('button', { name: 'Change password' })).toBeInViewport();
	await expect(nav.getByRole('button', { name: 'Sign out' })).toBeInViewport();
});

test('expanded: sheets open as a side panel at the trailing edge', async ({ page }) => {
	await login(page, OWNER);
	await gotoLoaded(page, '/discounts', '/api/discounts');
	await page.getByRole('button', { name: 'New discount' }).click();
	const sheet = page.getByRole('dialog');
	await expect(sheet).toBeVisible();
	await expect(async () => {
		const box = await sheet.boundingBox();
		expect(box && Math.round(box.x + box.width)).toBe(1280);
	}).toPass();
});
