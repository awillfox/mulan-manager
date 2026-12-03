<script lang="ts">
	import { animate } from 'animejs';
	import { springs, reduced } from '$lib/motion';

	let {
		checked = $bindable(false),
		label,
		disabled = false,
		onchange
	}: {
		checked?: boolean;
		label?: string;
		disabled?: boolean;
		onchange?: (v: boolean) => void;
	} = $props();

	let thumb = $state<HTMLElement | null>(null);
	let first = true;

	// Thumb x: spring.fast.spatial (reduced: instant). Track color is CSS.
	$effect(() => {
		const x = checked ? 20 : 0;
		if (!thumb) return;
		if (first || reduced()) {
			first = false;
			animate(thumb, { translateX: x, duration: 0 });
		} else animate(thumb, { translateX: x, ease: springs.fastSpatial() });
	});
</script>

<label class="flex min-h-11 items-center justify-between gap-3">
	{#if label}<span class="text-[var(--ios-label)]">{label}</span>{/if}
	<button
		type="button"
		role="switch"
		aria-checked={checked}
		aria-label={label}
		{disabled}
		onclick={() => {
			checked = !checked;
			onchange?.(checked);
		}}
		class="relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-40 {checked
			? 'bg-[var(--ios-green)]'
			: 'bg-[var(--ios-fill)] ring-1 ring-[var(--ios-control-border)] ring-inset'}"
		style="transition-timing-function: var(--ios-ease)"
	>
		<span
			bind:this={thumb}
			class="absolute top-[2px] left-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
		></span>
	</button>
</label>
