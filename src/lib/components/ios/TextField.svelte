<script lang="ts">
	import Icon from './Icon.svelte';

	let {
		value = $bindable(''),
		placeholder = '',
		type = 'text',
		inputmode,
		label,
		error = '',
		hint = '',
		disabled = false,
		maxlength,
		autocomplete,
		input = $bindable(null)
	}: {
		value?: string;
		placeholder?: string;
		type?: string;
		inputmode?: 'text' | 'numeric' | 'decimal';
		label?: string;
		/** Validation message shown under the field (spec §12 Q5). */
		error?: string;
		hint?: string;
		disabled?: boolean;
		maxlength?: number;
		autocomplete?: HTMLInputElement['autocomplete'];
		/** The <input>, so a form can focus its first invalid field. */
		input?: HTMLInputElement | null;
	} = $props();

	const id = `tf-${Math.random().toString(36).slice(2, 8)}`;
	const describedBy = $derived(
		[error ? `${id}-err` : '', hint ? `${id}-hint` : ''].filter(Boolean).join(' ') || undefined
	);
</script>

<div>
	{#if label}
		<label for={id} class="mb-1 block text-sm text-[var(--ios-label-secondary)]">{label}</label>
	{/if}
	<input
		{id}
		bind:this={input}
		{type}
		{inputmode}
		{placeholder}
		{disabled}
		{maxlength}
		{autocomplete}
		bind:value
		aria-invalid={error ? 'true' : undefined}
		aria-describedby={describedBy}
		class="h-11 w-full rounded-xl bg-[var(--ios-fill)] px-4 text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)] disabled:opacity-70 {error
			? 'ring-2 ring-[var(--ios-red)]'
			: ''}"
	/>
	{#if error}
		<p id="{id}-err" class="mt-1 flex items-center gap-1 text-sm text-[var(--ios-red)]">
			<Icon name="error" size={16} filled />{error}
		</p>
	{:else if hint}
		<p id="{id}-hint" class="mt-1 text-xs text-[var(--ios-label-secondary)]">{hint}</p>
	{/if}
</div>
