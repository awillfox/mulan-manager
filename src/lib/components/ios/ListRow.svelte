<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';
	let {
		onclick,
		divider = true,
		chevron = false,
		children,
		trailing
	}: {
		onclick?: () => void;
		divider?: boolean;
		/** Show a disclosure chevron (row opens a detail). */
		chevron?: boolean;
		children: Snippet;
		trailing?: Snippet;
	} = $props();
</script>

<!-- tabindex is only set when onclick makes the row an interactive role="button" -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	role={onclick ? 'button' : undefined}
	tabindex={onclick ? 0 : undefined}
	{onclick}
	onkeydown={(e) => {
		if (onclick && e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
			e.preventDefault();
			onclick();
		}
	}}
	class="flex min-h-11 items-center justify-between gap-3 bg-[var(--ios-card)] px-4 py-3 outline-offset-[-2px] {onclick
		? 'cursor-pointer hover:bg-[color-mix(in_srgb,var(--ios-card),var(--ios-label)_4%)] active:bg-[var(--ios-fill)]'
		: ''} {divider ? 'border-b border-[var(--ios-separator)]' : ''}"
>
	<div class="min-w-0 flex-1">{@render children()}</div>
	{#if trailing}<div class="shrink-0">{@render trailing()}</div>{/if}
	{#if chevron}<Icon
			name="chevron_right"
			size={20}
			class="-mr-1 text-[var(--ios-label-secondary)]"
		/>{/if}
</div>
