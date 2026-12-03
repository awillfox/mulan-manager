<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		title,
		back,
		trailing
	}: {
		title: string;
		/** Child pages: top-start back link to the parent (spec §2.2). */
		back?: { href: string; label: string };
		trailing?: Snippet;
	} = $props();

	// Large title scrolls away; an inline title fades into the sticky bar.
	let scrolled = $state(false);
</script>

<svelte:window onscroll={() => (scrolled = window.scrollY > 40)} />

<header
	class="sticky top-0 z-30 border-b bg-[var(--ios-nav-blur)] backdrop-blur-xl transition-colors duration-150 {scrolled
		? 'border-[var(--ios-separator)]'
		: 'border-transparent'}"
	style="-webkit-backdrop-filter: blur(20px)"
>
	<div
		class="grid min-h-[var(--nav-h)] grid-cols-[1fr_auto_1fr] items-center gap-2 px-2 medium:px-4"
	>
		<div class="justify-self-start">
			{#if back}
				<a
					href={resolve(back.href as Pathname)}
					class="flex min-h-11 items-center gap-0.5 rounded-lg pr-2 text-[var(--ios-blue)] hover:bg-[var(--ios-fill)]"
				>
					<Icon name="arrow_back_ios_new" size={20} />{back.label}
				</a>
			{/if}
		</div>
		<p
			aria-hidden="true"
			class="max-w-[50vw] truncate text-[1.0625rem] font-semibold text-[var(--ios-label)] transition-opacity duration-150 {scrolled
				? 'opacity-100'
				: 'opacity-0'}"
		>
			{title}
		</p>
		<div class="flex items-center justify-self-end">{@render trailing?.()}</div>
	</div>
</header>
<h1
	class="px-4 pt-1 pb-2 text-[2.125rem] leading-tight font-bold tracking-tight text-[var(--ios-label)]"
>
	{title}
</h1>
