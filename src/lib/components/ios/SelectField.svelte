<script lang="ts" generics="T">
	import Icon from './Icon.svelte';

	let {
		value = $bindable(),
		label,
		options,
		placeholder,
		disabled = false,
		error = ''
	}: {
		value?: T;
		label?: string;
		options: { label: string; value: T }[];
		/** Disabled first option (e.g. "— เลือกเหตุผล —"). */
		placeholder?: string;
		disabled?: boolean;
		error?: string;
	} = $props();

	const id = `sf-${Math.random().toString(36).slice(2, 8)}`;
</script>

<div>
	{#if label}<label for={id} class="mb-1 block text-sm text-[var(--ios-label-secondary)]"
			>{label}</label
		>{/if}
	<div class="relative">
		<select
			{id}
			bind:value
			{disabled}
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={error ? `${id}-err` : undefined}
			class="h-11 w-full appearance-none rounded-xl border-0 bg-[var(--ios-fill)] pr-10 pl-4 text-[var(--ios-label)] outline-none focus:ring-2 focus:ring-[var(--ios-blue)] disabled:opacity-70 {error
				? 'ring-2 ring-[var(--ios-red)]'
				: ''}"
		>
			{#if placeholder}<option value="" disabled>{placeholder}</option>{/if}
			{#each options as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
		</select>
		<span
			class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[var(--ios-label-secondary)]"
		>
			<Icon name="keyboard_arrow_down" size={20} />
		</span>
	</div>
	{#if error}
		<p id="{id}-err" class="mt-1 flex items-center gap-1 text-sm text-[var(--ios-red)]">
			<Icon name="error" size={16} filled />{error}
		</p>
	{/if}
</div>
