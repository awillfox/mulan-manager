<script lang="ts">
	import BottomSheet from './BottomSheet.svelte';
	import Icon from './Icon.svelte';

	type Option = { label: string; value: string | number | null };
	let {
		open = $bindable(false),
		title = 'Select',
		options,
		value = $bindable(),
		onselect
	}: {
		open?: boolean;
		title?: string;
		options: Option[];
		value?: string | number | null;
		onselect?: (v: string | number | null) => void;
	} = $props();

	function pick(v: string | number | null) {
		value = v;
		onselect?.(v);
		open = false;
	}
</script>

<BottomSheet bind:open {title}>
	<div class="overflow-hidden rounded-2xl bg-[var(--ios-card)]" role="listbox" aria-label={title}>
		{#each options as opt (String(opt.value))}
			{@const selected = value === opt.value}
			<button
				type="button"
				role="option"
				aria-selected={selected}
				onclick={() => pick(opt.value)}
				class="flex min-h-11 w-full items-center justify-between border-b border-[var(--ios-separator)] px-4 py-3 text-left last:border-0 hover:bg-[var(--ios-fill)] active:bg-[var(--ios-fill)]"
			>
				<span class="text-[var(--ios-label)]">{opt.label}</span>
				{#if selected}<Icon name="check" size={20} class="text-[var(--ios-blue)]" />{/if}
			</button>
		{/each}
	</div>
</BottomSheet>
