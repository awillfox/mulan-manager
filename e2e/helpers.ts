import { expect, type Page, type Response } from '@playwright/test';

export const OWNER = {
	user: process.env.E2E_USER ?? 'owner',
	pass: process.env.E2E_PASS ?? 'changeme123'
};
/** Optional: staff checks are skipped unless a staff account is provided. */
export const STAFF = process.env.E2E_STAFF_USER
	? { user: process.env.E2E_STAFF_USER, pass: process.env.E2E_STAFF_PASS ?? '' }
	: null;

export async function login(page: Page, who: { user: string; pass: string }) {
	// Record what the form actually sent and got back, so a failed login
	// explains itself instead of just "still on /login".
	const seen: string[] = [];
	const t0 = Date.now();
	const at = () => `+${Date.now() - t0}ms`;
	const onReq = (r: import('@playwright/test').Request) => {
		if (r.method() === 'POST' && new URL(r.url()).pathname === '/login')
			seen.push(`${at()} POST body=${r.postData()}`);
	};
	const onRes = async (r: Response) => {
		if (r.request().method() === 'POST' && new URL(r.url()).pathname === '/login')
			seen.push(`${at()} → ${r.status()} ${await r.text().catch(() => '?')}`);
	};
	page.on('request', onReq);
	page.on('response', onRes);
	await page.goto('/login');
	// Interact only once the page's modules have loaded (i.e. it has hydrated):
	// a pre-hydration native submit was once observed posting empty fields.
	await page.waitForLoadState('networkidle');
	await page.fill('input[name="username"]', who.user);
	await page.fill('input[name="password"]', who.pass);
	seen.push(
		`${at()} fields=${JSON.stringify(
			await page.evaluate(() =>
				['username', 'password'].map(
					(n) => (document.querySelector(`input[name="${n}"]`) as HTMLInputElement | null)?.value
				)
			)
		)}`
	);
	await page.click('button[type="submit"]');
	try {
		// One server round trip + client navigation. The dev server can take
		// several seconds under parallel load (observed: POST sent with the
		// right body, no response within the 5 s default), so allow 15 s.
		await expect(page).toHaveURL('/', { timeout: 15_000 });
		if (Date.now() - t0 > 3000) console.warn(`slow login ${at()}: ${seen.join(' | ')}`);
	} catch (e) {
		throw new Error(`login did not reach /: ${seen.join(' | ') || 'no POST /login seen'}`, {
			cause: e
		});
	} finally {
		page.off('request', onReq);
		page.off('response', onRes);
	}
}

/**
 * True for the app's own GET to the `/api/*` proxy. Match on the pathname
 * prefix: in dev, Vite also serves source modules like
 * `/src/lib/api/discounts.ts`, whose URL *contains* `/api/discounts` and
 * resolves before hydration (clicks then land on inert SSR markup).
 */
export function isApiGet(r: Response, api: string) {
	return r.request().method() === 'GET' && new URL(r.url()).pathname.startsWith(api);
}

/** Go to a page and wait for its list GET so the page has hydrated. */
export async function gotoLoaded(page: Page, path: string, api: string) {
	const loaded = page.waitForResponse((r) => isApiGet(r, api));
	await page.goto(path);
	await loaded;
}
