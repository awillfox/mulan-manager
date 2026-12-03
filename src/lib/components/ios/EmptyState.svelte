<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	import type { IconName } from '$lib/icons/registry';

	let {
		title,
		subtitle,
		icon,
		action
	}: { title: string; subtitle?: string; icon?: IconName; action?: Snippet } = $props();
</script>

<div class="flex flex-col items-center justify-center px-8 py-16 text-center">
	{#if icon}
		<span class="mb-3 text-[var(--ios-label-secondary)]"><Icon name={icon} size={40} /></span>
	{/if}
	<p class="text-lg font-semibold text-[var(--ios-label)]">{title}</p>
	{#if subtitle}<p class="mt-1 max-w-sm text-[var(--ios-label-secondary)]">{subtitle}</p>{/if}
	{#if action}<div class="mt-5">{@render action()}</div>{/if}
</div>
