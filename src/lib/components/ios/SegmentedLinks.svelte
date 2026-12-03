<script module lang="ts">
	// Survives the page remount between peer routes, so the pill can slide
	// from the previously selected segment to the new one.
	let lastIndex = -1;
</script>

<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { page } from '$app/state';
	import { animate } from 'animejs';
	import { springs, reduced } from '$lib/motion';
	import type { NavItem } from '$lib/nav';

	let { items, label }: { items: NavItem[]; label: string } = $props();

	let track = $state<HTMLElement | null>(null);
	let pill = $state<HTMLElement | null>(null);
	const index = $derived(items.findIndex((i) => i.href === page.url.pathname));

	function pos(i: number) {
		const a = track?.querySelectorAll<HTMLElement>('a')[i];
		return a ? { translateX: a.offsetLeft - 4, width: a.offsetWidth } : null;
	}

	$effect(() => {
		const i = index;
		if (!pill || i < 0) return;
		const to = pos(i);
		const from = lastIndex >= 0 && lastIndex !== i ? pos(lastIndex) : null;
		lastIndex = i;
		if (!to) return;
		if (!from || reduced()) animate(pill, { ...to, duration: 0 });
		else {
			animate(pill, { ...from, duration: 0 });
			animate(pill, { ...to, ease: springs.fastSpatial() });
		}
	});
</script>

<!-- Real links (not tabs): each segment is its own URL (spec §2.1 lateral peers). -->
<nav aria-label={label} class="px-4 pb-3">
	<div bind:this={track} class="relative flex gap-1 rounded-xl bg-[var(--ios-fill)] p-1">
		<span
			bind:this={pill}
			aria-hidden="true"
			class="absolute top-1 bottom-1 left-1 rounded-lg bg-[var(--ios-segment-selected)] shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
		></span>
		{#each items as item, i (item.href)}
			{@const active = i === index}
			<a
				href={resolve(item.href as Pathname)}
				aria-current={active ? 'page' : undefined}
				class="relative z-10 flex min-h-9 flex-1 items-center justify-center rounded-lg px-1 text-center text-sm {active
					? 'font-semibold text-[var(--ios-label)]'
					: 'font-medium text-[var(--ios-on-fill-secondary)]'}">{item.label}</a
			>
		{/each}
	</div>
</nav>
