<script lang="ts">
	import Icon from './Icon.svelte';

	// From → To date inputs + optional reset (Dashboard "Today", Orders "Last 7D").
	let {
		from = $bindable(''),
		to = $bindable(''),
		resetLabel,
		showReset = false,
		onreset,
		error = ''
	}: {
		from?: string;
		to?: string;
		resetLabel?: string;
		showReset?: boolean;
		onreset?: () => void;
		error?: string;
	} = $props();

	const field =
		'h-11 min-w-0 flex-1 rounded-xl border-0 bg-[var(--ios-card)] px-3 text-[var(--ios-label)] focus:ring-2 focus:ring-[var(--ios-blue)]';
</script>

<div>
	<div class="flex items-center gap-2 text-sm">
		<Icon name="date_range" size={22} class="text-[var(--ios-label-secondary)]" />
		<input
			type="date"
			aria-label="From date"
			bind:value={from}
			class={field}
			aria-invalid={error ? 'true' : undefined}
		/>
		<span class="text-[var(--ios-label-secondary)]" aria-hidden="true">→</span>
		<input
			type="date"
			aria-label="To date"
			bind:value={to}
			class={field}
			aria-invalid={error ? 'true' : undefined}
		/>
		{#if showReset && resetLabel}
			<button
				type="button"
				class="min-h-11 shrink-0 rounded-lg px-2 font-medium text-[var(--ios-blue)] hover:bg-[var(--ios-fill)]"
				onclick={onreset}>{resetLabel}</button
			>
		{/if}
	</div>
	{#if error}
		<p class="mt-1 flex items-center gap-1 px-1 text-sm text-[var(--ios-red)]" role="alert">
			<Icon name="error" size={16} filled />{error}
		</p>
	{/if}
</div>
