<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { page } from '$app/state';
	import { env } from '$env/dynamic/public';
	import { bookymanLoginUrl } from '$lib/bookyman';
	import Icon from './Icon.svelte';
	import { CATALOG, STORE, DISPLAY, type NavItem } from '$lib/nav';
	import { openChangePassword } from '$lib/components/account.svelte';

	const path = $derived(page.url.pathname);
	const user = $derived(page.data.user as { name: string; role: string } | null);

	const top: NavItem[] = [
		{ href: '/', label: 'Dashboard', icon: 'bar_chart' },
		{ href: '/orders', label: 'Orders', icon: 'receipt_long' }
	];
	// Menu expands to its lateral peers + Print menu; Items is the Menu link itself.
	const menuChildren: NavItem[] = [
		...CATALOG.slice(1),
		{ href: '/menu-generator', label: 'Print menu', icon: 'print' }
	];
	const music = bookymanLoginUrl(env.PUBLIC_BOOKYMAN_URL, env.PUBLIC_BOOKYMAN_KEY);
</script>

{#snippet link(item: NavItem, indent = false)}
	{@const active = path === item.href}
	<a
		href={resolve(item.href as Pathname)}
		aria-current={active ? 'page' : undefined}
		class="flex min-h-9 items-center gap-3 rounded-xl px-2 text-sm font-medium hover:bg-[var(--ios-fill)] {indent
			? 'pl-9'
			: ''} {active ? 'bg-[var(--ios-fill)] text-[var(--ios-blue)]' : 'text-[var(--ios-label)]'}"
	>
		<Icon name={item.icon} filled={active} size={indent ? 20 : 22} />{item.label}
	</a>
{/snippet}

{#snippet group(title: string, items: NavItem[])}
	<div class="flex flex-col gap-0.5">
		<p
			class="mb-1 px-2 text-xs font-semibold tracking-wide text-[var(--ios-label-secondary)] uppercase"
		>
			{title}
		</p>
		{#each items as item (item.href)}{@render link(item)}{/each}
	</div>
{/snippet}

<nav
	aria-label="Primary"
	class="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-[var(--ios-separator)] bg-[var(--ios-nav-blur)] px-3 py-5 backdrop-blur-xl"
	style="-webkit-backdrop-filter: blur(20px)"
>
	<div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-3">
		<p class="px-2 text-lg font-bold text-[var(--ios-label)]">Manager</p>
		<div class="flex flex-col gap-0.5">
			{#each top as item (item.href)}{@render link(item)}{/each}
			{@render link({ href: '/menu', label: 'Menu', icon: 'local_cafe' })}
			{#each menuChildren as item (item.href)}{@render link(item, true)}{/each}
			{@render link({ href: '/members', label: 'Members', icon: 'group' })}
		</div>
		{@render group('Store', STORE)}
		{@render group('Customer display', DISPLAY)}
		<div class="flex flex-col gap-0.5">
			<p
				class="mb-1 px-2 text-xs font-semibold tracking-wide text-[var(--ios-label-secondary)] uppercase"
			>
				Apps
			</p>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- external magic-link URL, not an app route -->
			<a
				href={music}
				rel="noreferrer"
				class="flex min-h-9 items-center gap-3 rounded-xl px-2 text-sm font-medium text-[var(--ios-label)] hover:bg-[var(--ios-fill)]"
			>
				<Icon name="music_note" size={22} />Music player
				<Icon name="open_in_new" size={16} class="ml-auto text-[var(--ios-label-secondary)]" />
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	</div>

	<!-- Account footer: desktop access to password + sign out (fixes F2) -->
	<div class="shrink-0 border-t border-[var(--ios-separator)] pt-3">
		<div class="flex items-center gap-2 px-2">
			<Icon name="person" size={22} class="text-[var(--ios-label-secondary)]" />
			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-semibold text-[var(--ios-label)]">{user?.name ?? ''}</p>
				<p class="text-xs text-[var(--ios-label-secondary)] capitalize">{user?.role ?? ''}</p>
			</div>
		</div>
		<div class="mt-2 flex gap-1">
			<button
				type="button"
				onclick={openChangePassword}
				class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium text-[var(--ios-blue)] hover:bg-[var(--ios-fill)]"
			>
				<Icon name="key" size={18} />Change password
			</button>
			<form method="POST" action="/logout" class="flex-1">
				<button
					type="submit"
					class="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-medium text-[var(--ios-red)] hover:bg-[var(--ios-fill)]"
				>
					<Icon name="logout" size={18} />Sign out
				</button>
			</form>
		</div>
	</div>
</nav>
