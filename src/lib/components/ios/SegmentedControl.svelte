<script lang="ts">
	import { animate } from 'animejs';
	import { springs, reduced } from '$lib/motion';

	let {
		options,
		value = $bindable(),
		label,
		disabled = false
	}: {
		options: { label: string; value: string }[];
		value?: string;
		label?: string;
		disabled?: boolean;
	} = $props();

	let track = $state<HTMLElement | null>(null);
	let pill = $state<HTMLElement | null>(null);
	let placed = false;

	// The selected pill slides between segments (spring.fast.spatial; reduced: instant).
	function place() {
		if (!track || !pill) return;
		const i = options.findIndex((o) => o.value === value);
		const btn = track.querySelectorAll<HTMLElement>('[role="tab"]')[i];
		if (!btn) return;
		const to = { translateX: btn.offsetLeft - 4, width: btn.offsetWidth };
		if (!placed || reduced()) {
			placed = true;
			animate(pill, { ...to, duration: 0 });
		} else animate(pill, { ...to, ease: springs.fastSpatial() });
	}

	$effect(() => {
		void value;
		void options.length;
		place();
	});

	$effect(() => {
		if (!track) return;
		const ro = new ResizeObserver(() => {
			placed = false;
			place();
		});
		ro.observe(track);
		return () => ro.disconnect();
	});
</script>

<div
	bind:this={track}
	class="relative flex gap-1 rounded-xl bg-[var(--ios-fill)] p-1 {disabled ? 'opacity-70' : ''}"
	role="tablist"
	aria-label={label}
>
	<span
		bind:this={pill}
		aria-hidden="true"
		class="absolute top-1 bottom-1 left-1 rounded-lg bg-[var(--ios-segment-selected)] shadow-[0_1px_3px_rgb(0_0_0/0.15)]"
	></span>
	{#each options as opt (opt.value)}
		{@const selected = value === opt.value}
		<button
			type="button"
			role="tab"
			aria-selected={selected}
			{disabled}
			onclick={() => (value = opt.value)}
			class="relative z-10 min-h-9 flex-1 rounded-lg px-1 text-sm {selected
				? 'font-semibold text-[var(--ios-label)]'
				: 'font-medium text-[var(--ios-on-fill-secondary)]'}"
		>
			{opt.label}
		</button>
	{/each}
</div>
