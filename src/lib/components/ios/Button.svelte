<script lang="ts">
	import type { Snippet } from 'svelte';
	import { pressable } from '$lib/motion';

	let {
		variant = 'filled',
		type = 'button',
		size = 'md',
		disabled = false,
		onclick,
		label,
		children
	}: {
		variant?: 'filled' | 'tinted' | 'plain' | 'destructive';
		type?: 'button' | 'submit';
		/** sm = compact header action (still ≥44px tall target). */
		size?: 'md' | 'sm';
		disabled?: boolean;
		onclick?: () => void;
		/** Accessible name when the visible content is an icon only. */
		label?: string;
		children: Snippet;
	} = $props();

	const styles = {
		filled: 'bg-[var(--ios-primary)] text-[var(--ios-on-primary)] hover:brightness-110',
		tinted: 'bg-[var(--ios-fill)] text-[var(--ios-blue)] hover:brightness-95',
		plain: 'text-[var(--ios-blue)] hover:bg-[var(--ios-fill)]',
		destructive: 'bg-[var(--ios-destructive)] text-white hover:brightness-110'
	};
</script>

<button
	{type}
	{disabled}
	{onclick}
	aria-label={label}
	use:pressable
	class="flex min-w-11 items-center justify-center gap-1.5 rounded-xl font-semibold transition-[filter,background-color] duration-150 disabled:opacity-40 {size ===
	'sm'
		? 'h-11 px-3'
		: 'h-11 px-5'} {styles[variant]}"
	style="transition-timing-function: var(--ios-ease)"
>
	{@render children()}
</button>
