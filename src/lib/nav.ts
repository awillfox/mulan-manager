// Information architecture (spec §2.1). One tree, shown as a tab bar below
// 840px and as a side bar at expanded width. URLs are unchanged.
import type { IconName } from '$lib/icons/registry';

export type NavItem = { href: string; label: string; icon: IconName };

export const TABS: NavItem[] = [
	{ href: '/', label: 'Dashboard', icon: 'bar_chart' },
	{ href: '/orders', label: 'Orders', icon: 'receipt_long' },
	{ href: '/menu', label: 'Menu', icon: 'local_cafe' },
	{ href: '/members', label: 'Members', icon: 'group' },
	{ href: '/more', label: 'More', icon: 'more_horiz' }
];

/** Lateral peers under the Menu tab, in segment order. */
export const CATALOG: NavItem[] = [
	{ href: '/menu', label: 'Items', icon: 'local_cafe' },
	{ href: '/option-groups', label: 'Option groups', icon: 'tune' },
	{ href: '/discounts', label: 'Discounts', icon: 'percent' }
];

/** Child pages and the tab they belong to (back button target). */
export const PARENT: Record<string, { href: string; label: string }> = {
	'/menu-generator': { href: '/menu', label: 'Menu' },
	'/cashiers': { href: '/more', label: 'More' },
	'/drawer': { href: '/more', label: 'More' },
	'/settings': { href: '/more', label: 'More' },
	'/images': { href: '/more', label: 'More' }
};

/** Store/display destinations listed under More (and the side bar). */
export const STORE: NavItem[] = [
	{ href: '/drawer', label: 'Cash drawer', icon: 'payments' },
	{ href: '/cashiers', label: 'Cashiers', icon: 'badge' },
	{ href: '/settings', label: 'Settings', icon: 'settings' }
];
export const DISPLAY: NavItem[] = [
	{ href: '/images', label: 'Display images', icon: 'photo_library' }
];

/** Which tab is "current" for a path (the tab bar highlights it). */
export function tabFor(path: string): string {
	if (CATALOG.some((c) => c.href === path) || path === '/menu-generator') return '/menu';
	if (PARENT[path]?.href === '/more') return '/more';
	return TABS.find((t) => t.href === path)?.href ?? '/';
}

export type NavKind = 'top' | 'forward' | 'back' | 'lateral-left' | 'lateral-right' | 'none';

/** Spec §6.1: which transition a route change gets. */
export function navKind(from: string | undefined, to: string): NavKind {
	if (!from || from === to) return 'none';
	const a = CATALOG.findIndex((c) => c.href === from);
	const b = CATALOG.findIndex((c) => c.href === to);
	if (a >= 0 && b >= 0) return b > a ? 'lateral-right' : 'lateral-left';
	if (PARENT[to] && tabFor(to) === tabFor(from) && !PARENT[from]) return 'forward';
	if (PARENT[from] && tabFor(to) === tabFor(from) && !PARENT[to]) return 'back';
	return 'top';
}
