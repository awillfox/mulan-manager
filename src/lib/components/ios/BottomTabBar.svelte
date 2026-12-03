<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import { TABS, tabFor } from '$lib/nav';
	import { reduced } from '$lib/motion';

	const current = $derived(tabFor(page.url.pathname));

	// Re-tapping the active tab returns to the top (spec §2.2).
	function onclick(e: MouseEvent, href: string) {
		if (href === page.url.pathname) {
			e.preventDefault();
			window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
		}
	}
</script>

<nav
	aria-label="Primary"
	class="sticky bottom-0 z-30 flex border-t border-[var(--ios-separator)] bg-[var(--ios-nav-blur)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
	style="-webkit-backdrop-filter: blur(20px)"
>
	{#each TABS as tab (tab.href)}
		{@const active = current === tab.href}
		<a
			href={resolve(tab.href as Pathname)}
			aria-current={active ? 'page' : undefined}
			onclick={(e) => onclick(e, tab.href)}
			class="flex min-h-[var(--tab-h)] flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.6875rem] leading-tight font-medium transition-colors duration-150 {active
				? 'text-[var(--ios-blue)]'
				: 'text-[var(--ios-label-secondary)]'}"
		>
			<Icon name={tab.icon} filled={active} size={24} />
			<span class="text-center">{tab.label}</span>
		</a>
	{/each}
</nav>
