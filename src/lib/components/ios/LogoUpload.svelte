<script lang="ts">
	import Button from './Button.svelte';
	let {
		logoUrl = '/api/settings/logo',
		version = 0,
		disabled = false,
		onpick,
		onremove
	}: {
		logoUrl?: string;
		version?: number;
		/** Hide the write actions (staff: logo writes are owner-only). */
		disabled?: boolean;
		onpick?: (file: File) => void;
		onremove?: () => void;
	} = $props();

	let fileInput = $state<HTMLInputElement | null>(null);
	// Which version failed to load: a new upload bumps `version`, so the
	// preview retries instead of sticking on "No logo".
	let failedVersion = $state<number | null>(null);
	const failed = $derived(failedVersion === version);

	function choose() {
		fileInput?.click();
	}
	function onchange(e: Event) {
		const input = e.target as HTMLInputElement;
		const f = input.files?.[0];
		input.value = ''; // allow re-selecting the same file
		if (f) onpick?.(f);
	}
</script>

<div class="flex items-center gap-4">
	<div
		class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--ios-fill)]"
	>
		{#if failed}
			<span class="text-xs text-[var(--ios-label-secondary)]">No logo</span>
		{:else}
			<img
				src={`${logoUrl}?v=${version}`}
				alt="Shop logo"
				class="h-full w-full object-contain"
				onerror={() => (failedVersion = version)}
			/>
		{/if}
	</div>
	{#if !disabled}
		<div class="flex flex-wrap gap-2">
			<Button variant="tinted" onclick={choose}>Upload</Button>
			<Button variant="plain" onclick={() => onremove?.()}>Remove</Button>
		</div>
		<input
			bind:this={fileInput}
			type="file"
			accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
			class="hidden"
			{onchange}
		/>
	{/if}
</div>
