<script lang="ts">
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import { showToast } from '$lib/components/ios/toast.svelte';
	import { changePassword } from '$lib/api/account';
	import { account } from './account.svelte';

	let current = $state('');
	let next = $state('');
	let confirm = $state('');
	let saving = $state(false);
	let errors = $state<{ current?: string; next?: string; confirm?: string }>({});
	let inputs = $state<Record<string, HTMLInputElement | null>>({
		current: null,
		next: null,
		confirm: null
	});

	// Fresh form every time it opens.
	$effect(() => {
		if (!account.pwOpen) return;
		current = next = confirm = '';
		errors = {};
	});

	const dirty = $derived(!!(current || next || confirm));

	async function submit() {
		const e: typeof errors = {};
		if (!current) e.current = 'Enter your current password';
		if (next.length < 8) e.next = 'New password must be at least 8 characters';
		else if (next !== confirm) e.confirm = 'New passwords do not match';
		errors = e;
		const first = (['current', 'next', 'confirm'] as const).find((k) => e[k]);
		if (first) return inputs[first]?.focus();
		saving = true;
		try {
			await changePassword(current, next);
			account.pwOpen = false;
			showToast('Password changed');
		} catch (err) {
			showToast((err as Error).message, 'error');
		} finally {
			saving = false;
		}
	}
</script>

<BottomSheet bind:open={account.pwOpen} title="Change password" {dirty}>
	{#snippet trailing()}
		<Button size="sm" onclick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
	{/snippet}
	<form
		class="space-y-4 pb-2"
		onsubmit={(e) => {
			e.preventDefault();
			submit();
		}}
	>
		<TextField
			label="Current password"
			bind:value={current}
			bind:input={inputs.current}
			type="password"
			autocomplete="current-password"
			placeholder="••••••••"
			error={errors.current}
		/>
		<TextField
			label="New password (min 8)"
			bind:value={next}
			bind:input={inputs.next}
			type="password"
			autocomplete="new-password"
			placeholder="••••••••"
			error={errors.next}
		/>
		<TextField
			label="Confirm new password"
			bind:value={confirm}
			bind:input={inputs.confirm}
			type="password"
			autocomplete="new-password"
			placeholder="••••••••"
			error={errors.confirm}
		/>
		<button type="submit" class="hidden" aria-hidden="true" tabindex="-1"></button>
	</form>
</BottomSheet>
