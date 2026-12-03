<script lang="ts">
	import Icon from './Icon.svelte';
	import { pressable } from '$lib/motion';

	// −/value/+ with 44px targets. `ondec`/`oninc` keep the caller's own
	// clamping rules (drawer counts, void quantities) unchanged.
	let {
		label,
		canDec = true,
		canInc = true,
		ondec,
		oninc,
		children
	}: {
		/** What is being counted, for the buttons' accessible names. */
		label: string;
		canDec?: boolean;
		canInc?: boolean;
		ondec: () => void;
		oninc: () => void;
		children: import('svelte').Snippet;
	} = $props();
</script>

<div class="flex items-center gap-2">
	<button
		type="button"
		aria-label="Decrease {label}"
		disabled={!canDec}
		onclick={ondec}
		use:pressable
		class="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ios-fill)] text-[var(--ios-label)] ring-1 ring-[var(--ios-control-border)] ring-inset disabled:opacity-40"
	>
		<Icon name="remove" size={22} />
	</button>
	{@render children()}
	<button
		type="button"
		aria-label="Increase {label}"
		disabled={!canInc}
		onclick={oninc}
		use:pressable
		class="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--ios-fill)] text-[var(--ios-label)] ring-1 ring-[var(--ios-control-border)] ring-inset disabled:opacity-40"
	>
		<Icon name="add" size={22} />
	</button>
</div>
