<script lang="ts">
	// Holds the final layout's space while loading (spec §2.3). Pulses unless
	// reduced motion is on (the global CSS rule stops the animation).
	let { rows = 5, variant = 'list' }: { rows?: number; variant?: 'list' | 'kpi' | 'cards' } =
		$props();
</script>

<div role="status" aria-label="Loading" class="space-y-4">
	{#if variant === 'kpi'}
		<div class="h-32 animate-pulse rounded-2xl bg-[var(--ios-card)]"></div>
		<div class="grid grid-cols-3 gap-3">
			{#each [0, 1, 2] as i (i)}<div
					class="h-20 animate-pulse rounded-2xl bg-[var(--ios-card)]"
				></div>{/each}
		</div>
		<div class="h-56 animate-pulse rounded-2xl bg-[var(--ios-card)]"></div>
	{:else if variant === 'cards'}
		{#each Array(rows), i (i)}<div
				class="h-24 animate-pulse rounded-2xl bg-[var(--ios-card)]"
			></div>{/each}
	{:else}
		<div class="overflow-hidden rounded-2xl bg-[var(--ios-card)]">
			{#each Array(rows), i (i)}
				<div
					class="flex items-center gap-3 border-b border-[var(--ios-separator)] px-4 py-3 last:border-0"
				>
					<div class="h-4 flex-1 animate-pulse rounded bg-[var(--ios-fill)]"></div>
					<div class="h-4 w-16 animate-pulse rounded bg-[var(--ios-fill)]"></div>
				</div>
			{/each}
		</div>
	{/if}
	<span class="sr-only">Loading…</span>
</div>
