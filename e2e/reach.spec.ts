import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { OWNER, STAFF, login } from './helpers';

// Every (app) page, from the filesystem, so a new route without a way to reach
// it on a phone fails here instead of shipping.
const ROUTES_DIR = join(process.cwd(), 'src/routes/(app)');
const ALL = [
	'/',
	...readdirSync(ROUTES_DIR)
		.filter((d) => statSync(join(ROUTES_DIR, d)).isDirectory())
		.map((d) => `/${d}`)
].sort();

function trackErrors(page: Page) {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	return errors;
}

test('compact: every page is reachable by tapping from the tab bar', async ({ page }) => {
	const errors = trackErrors(page);
	await login(page, OWNER);
	const tabs = page.getByRole('navigation', { name: 'Primary' });
	const seen = new Set<string>();
	// NavBar back link: named after its parent ("Menu"/"More"), in the header.
	const back = (label: string) =>
		page.locator('header').getByRole('link', { name: label, exact: true });
	const h1 = (name: string) => page.getByRole('heading', { level: 1, name, exact: true });
	const at = async (path: string, heading: string) => {
		await expect(page).toHaveURL(path);
		await expect(h1(heading)).toBeVisible();
		seen.add(path);
	};

	await at('/', 'Dashboard');
	await tabs.getByRole('link', { name: 'Orders' }).click();
	await at('/orders', 'Orders');

	await tabs.getByRole('link', { name: 'Menu' }).click();
	await at('/menu', 'Menu');
	await page.getByRole('link', { name: 'Print menu' }).click();
	await at('/menu-generator', 'Menu Generator');
	await back('Menu').click();
	await at('/menu', 'Menu');
	await page.getByRole('link', { name: 'Option groups', exact: true }).click();
	await at('/option-groups', 'Option Groups');
	await page.getByRole('link', { name: 'Discounts', exact: true }).click();
	await at('/discounts', 'Discounts');

	await tabs.getByRole('link', { name: 'Members' }).click();
	await at('/members', 'Members');

	for (const [link, path, heading] of [
		['Cash drawer', '/drawer', 'Cash Drawer'],
		['Cashiers', '/cashiers', 'Cashiers'],
		['Settings', '/settings', 'Settings'],
		['Display images', '/images', 'Display Images']
	]) {
		await tabs.getByRole('link', { name: 'More' }).click();
		await at('/more', 'More');
		await page.getByRole('main').getByRole('link', { name: link, exact: true }).click();
		await at(path, heading);
		// Every More child leads back to More.
		await back('More').click();
		await at('/more', 'More');
	}

	expect([...seen].sort()).toEqual(ALL);
	expect(errors).toEqual([]);
});

test('compact: staff see Orders as owner-only and More without errors', async ({ page }) => {
	test.skip(!STAFF, 'E2E_STAFF_USER not set');
	const errors = trackErrors(page);
	await login(page, STAFF!);
	const tabs = page.getByRole('navigation', { name: 'Primary' });
	await tabs.getByRole('link', { name: 'Orders' }).click();
	await expect(page.getByText('Only the owner can view orders and sales reports.')).toBeVisible();
	await expect(page.getByRole('button', { name: 'Export .xlsx' })).toHaveCount(0);
	await tabs.getByRole('link', { name: 'More' }).click();
	await expect(page.getByRole('main').getByText('staff', { exact: true })).toBeVisible();
	await page.getByRole('main').getByRole('link', { name: 'Settings', exact: true }).click();
	await expect(page.getByRole('note')).toContainText('Owner only.');
	await expect(page.getByRole('button', { name: 'Save' })).toHaveCount(0);
	expect(errors).toEqual([]);
});
