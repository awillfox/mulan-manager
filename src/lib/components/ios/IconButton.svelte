<script lang="ts">
	import Icon from './Icon.svelte';
	import type { IconName } from '$lib/icons/registry';
	import { pressable } from '$lib/motion';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';

	let {
		icon,
		label,
		onclick,
		disabled = false,
		tone = 'tint',
		pressed,
		size = 24,
		href
	}: {
		icon: IconName;
		/** Required: icon-only buttons need an accessible name (also the tooltip). */
		label: string;
		onclick?: (e: MouseEvent) => void;
		disabled?: boolean;
		tone?: 'tint' | 'label' | 'destructive';
		/** For toggle buttons (e.g. show/hide in PDF). */
		pressed?: boolean;
		size?: number;
		/** Renders a link to an app route instead of a button. */
		href?: Pathname;
	} = $props();

	const tones = {
		tint: 'text-[var(--ios-blue)]',
		label: 'text-[var(--ios-label-secondary)]',
		destructive: 'text-[var(--ios-red)]'
	};
</script>

{#if href}
	<a
		href={resolve(href)}
		aria-label={label}
		title={label}
		use:pressable
		class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--ios-fill)] active:bg-[var(--ios-fill)] {tones[
			tone
		]}"
	>
		<Icon name={icon} {size} />
	</a>
{:else}
	<button
		type="button"
		aria-label={label}
		title={label}
		aria-pressed={pressed}
		{disabled}
		{onclick}
		use:pressable
		class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--ios-fill)] active:bg-[var(--ios-fill)] disabled:opacity-40 {tones[
			tone
		]}"
	>
		<Icon name={icon} {size} />
	</button>
{/if}
