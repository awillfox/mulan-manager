<script lang="ts">
	import Icon from './Icon.svelte';
	let {
		value = $bindable(''),
		placeholder = 'Search',
		label = placeholder
	}: { value?: string; placeholder?: string; label?: string } = $props();
</script>

<div
	class="flex h-11 items-center gap-2 rounded-xl bg-[var(--ios-fill)] px-3 focus-within:ring-2 focus-within:ring-[var(--ios-blue)]"
>
	<Icon name="search" size={20} class="text-[var(--ios-on-fill-secondary)]" />
	<input
		type="search"
		aria-label={label}
		{placeholder}
		bind:value
		class="h-full w-full border-0 bg-transparent p-0 text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-0"
	/>
</div>
