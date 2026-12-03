<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from '$lib/icons/registry';

	// Status pill: always text (never color alone), optional icon.
	let {
		tone = 'neutral',
		icon,
		children
	}: {
		tone?: 'neutral' | 'success' | 'danger' | 'info';
		icon?: IconName;
		children: Snippet;
	} = $props();

	const tones = {
		neutral: 'bg-[var(--ios-fill)] text-[var(--ios-on-fill-secondary)]',
		success: 'bg-[var(--ios-success-soft)] text-[var(--ios-success-text)]',
		danger: 'bg-[var(--ios-red-soft)] text-[var(--ios-red)]',
		info: 'bg-[var(--ios-fill)] text-[var(--ios-blue)]'
	};
</script>

<span
	class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium {tones[
		tone
	]}"
>
	{#if icon}<Icon name={icon} size={14} filled />{/if}{@render children()}
</span>
