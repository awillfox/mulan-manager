<script lang="ts">
	import { onNavigate, afterNavigate } from '$app/navigation';
	import BottomTabBar from '$lib/components/ios/BottomTabBar.svelte';
	import SideNav from '$lib/components/ios/SideNav.svelte';
	import ToastHost from '$lib/components/ios/ToastHost.svelte';
	import ConfirmHost from '$lib/components/ios/ConfirmHost.svelte';
	import ChangePasswordSheet from '$lib/components/ChangePasswordSheet.svelte';
	import { navKind, type NavKind } from '$lib/nav';
	import { navIn, navOut } from '$lib/motion';
	let { children } = $props();

	let main = $state<HTMLElement | null>(null);
	let pending: NavKind = 'none';

	// Spec §6.1. Top-level: quick fade-out, then fade-in. Hierarchy/lateral:
	// slide + fade in (the old page's DOM is gone, so no exit slide).
	onNavigate((nav) => {
		pending = navKind(nav.from?.url.pathname, nav.to?.url.pathname ?? '');
		// A cancelled/failed navigation must never leave the page invisible.
		nav.complete.catch(() => main && navIn(main, 'top'));
		if (pending === 'top' && main) return navOut(main);
	});

	afterNavigate(() => {
		if (main && pending !== 'none') navIn(main, pending as Exclude<NavKind, 'none'>);
		pending = 'none';
	});
</script>

<a
	href="#main"
	class="sr-only z-50 rounded-lg bg-[var(--ios-card)] px-3 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
	>Skip to content</a
>
<div class="flex min-h-screen bg-[var(--ios-grouped-bg)]">
	<div class="hidden expanded:block"><SideNav /></div>
	<div class="flex min-h-screen min-w-0 flex-1 flex-col">
		<main
			id="main"
			bind:this={main}
			class="flex-1 medium:mx-auto medium:w-full medium:max-w-3xl expanded:max-w-6xl expanded:px-4"
		>
			{@render children?.()}
		</main>
		<div class="expanded:hidden"><BottomTabBar /></div>
	</div>
</div>
<ToastHost />
<ConfirmHost />
<ChangePasswordSheet />
