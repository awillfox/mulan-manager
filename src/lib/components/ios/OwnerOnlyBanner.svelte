<script lang="ts">
	import Icon from './Icon.svelte';
	import { isOwner } from '$lib/role.svelte';

	// Shown to staff on pages whose writes the backend restricts to the owner.
	let {
		message = 'You can view this page. Only the owner can make changes.'
	}: { message?: string } = $props();
</script>

{#if !isOwner()}
	<div
		role="note"
		class="mx-4 mb-3 flex items-start gap-2 rounded-xl bg-[var(--ios-fill)] px-3 py-2.5 text-sm text-[var(--ios-on-fill-secondary)]"
	>
		<Icon name="lock" size={18} filled class="mt-0.5" />
		<span><strong class="font-semibold text-[var(--ios-label)]">Owner only.</strong> {message}</span
		>
	</div>
{/if}
