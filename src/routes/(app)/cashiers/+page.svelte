<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Badge from '$lib/components/ios/Badge.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import SelectField from '$lib/components/ios/SelectField.svelte';
	import Toggle from '$lib/components/ios/Toggle.svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { PARENT } from '$lib/nav';
	import {
		listCashiers,
		createCashier,
		updateCashier,
		updateCashierPin,
		deleteCashier,
		type Cashier
	} from '$lib/api/cashiers';

	let cashiers = $state<Cashier[]>([]);
	let loaded = $state(false);
	let errored = $state(false);
	let sheetOpen = $state(false);
	let editing = $state<Cashier | null>(null);
	let fLogin = $state('');
	let fName = $state('');
	let fPin = $state('');
	let fActive = $state(true);
	let fRole = $state<'cashier' | 'manager'>('cashier');
	let newPin = $state('');
	let saving = $state(false);
	let pinSaving = $state(false);
	let errors = $state<{ login?: string; name?: string; pin?: string; newPin?: string }>({});
	let inputs = $state<Record<string, HTMLInputElement | null>>({
		login: null,
		name: null,
		pin: null,
		newPin: null
	});
	let snapshot = '';

	const owner = $derived(isOwner());
	const form = () => JSON.stringify([fLogin, fName, fPin, fActive, fRole, newPin]);
	const dirty = $derived(sheetOpen && owner && form() !== snapshot);

	async function refresh() {
		try {
			cashiers = await listCashiers();
			errored = false;
		} catch (e) {
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}
	function open(c: Cashier | null) {
		editing = c;
		fLogin = c?.login_id ?? '';
		fName = c?.name ?? '';
		fPin = '';
		fActive = c?.active ?? true;
		fRole = c?.role ?? 'cashier';
		newPin = '';
		errors = {};
		snapshot = form();
		sheetOpen = true;
	}

	async function save() {
		const e: typeof errors = {};
		if (!fName.trim()) e.name = 'Name is required';
		if (!editing) {
			if (!fLogin.trim()) e.login = 'Login ID is required';
			if (fPin.length < 4) e.pin = 'PIN must be at least 4 digits';
		}
		errors = e;
		const first = (['login', 'name', 'pin'] as const).find((k) => e[k]);
		if (first) return inputs[first]?.focus();
		saving = true;
		try {
			if (editing) await updateCashier(editing.id, fName.trim(), fActive, fRole);
			else await createCashier(fLogin.trim(), fName.trim(), fPin, fRole);
			sheetOpen = false;
			await refresh();
			showToast('Saved');
		} catch (err) {
			showToast(errorMessage(err), 'error');
		} finally {
			saving = false;
		}
	}
	async function changePin() {
		if (!editing) return;
		errors = { ...errors, newPin: newPin.length < 4 ? 'PIN must be at least 4 digits' : '' };
		if (errors.newPin) return inputs.newPin?.focus();
		pinSaving = true;
		try {
			await updateCashierPin(editing.id, newPin);
			newPin = '';
			snapshot = form(); // the PIN change is saved on its own
			showToast('PIN updated');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			pinSaving = false;
		}
	}
	async function remove() {
		if (!editing) return;
		if (!(await ask({ title: 'Delete this cashier?' }))) return;
		try {
			await deleteCashier(editing.id);
			sheetOpen = false;
			await refresh();
			showToast('Deleted');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	$effect(() => {
		refresh();
	});
</script>

<NavBar title="Cashiers" back={PARENT['/cashiers']}>
	{#snippet trailing()}
		<IconButton icon="add" label="New cashier" onclick={() => open(null)} disabled={!owner} />
	{/snippet}
</NavBar>
<OwnerOnlyBanner />

<div class="space-y-3 px-4 pt-1 pb-6">
	{#if !loaded}
		<Skeleton rows={3} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load cashiers" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if cashiers.length === 0}
		<EmptyState icon="badge" title="No cashiers" subtitle="Add POS staff logins.">
			{#snippet action()}
				{#if owner}<Button onclick={() => open(null)}>Add cashier</Button>{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<Card padded={false}>
			<div use:staggerIn>
				{#each cashiers as c, i (c.id)}
					<ListRow divider={i < cashiers.length - 1} onclick={() => open(c)} chevron>
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium text-[var(--ios-label)]">{c.name}</span>
							<span class="text-sm text-[var(--ios-label-secondary)]">{c.login_id}</span>
							{#if c.role === 'manager'}<Badge tone="info">Manager</Badge>{/if}
							{#if !c.active}<Badge>Off</Badge>{/if}
						</div>
					</ListRow>
				{/each}
			</div>
		</Card>
	{/if}
</div>

<BottomSheet
	bind:open={sheetOpen}
	title={editing ? (owner ? 'Edit cashier' : 'Cashier') : 'New cashier'}
	closeLabel={owner ? 'Cancel' : 'Close'}
	{dirty}
>
	{#snippet trailing()}
		{#if owner}
			<Button size="sm" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
		{/if}
	{/snippet}
	<div class="space-y-5 pb-2">
		{#if !editing}
			<TextField
				label="Login ID"
				bind:value={fLogin}
				bind:input={inputs.login}
				placeholder="e.g. nate"
				autocomplete="off"
				error={errors.login}
			/>
		{/if}
		<TextField
			label="Name"
			bind:value={fName}
			bind:input={inputs.name}
			placeholder="Display name"
			error={errors.name}
			disabled={!owner}
		/>
		{#if !editing}
			<TextField
				label="PIN (min 4 digits)"
				bind:value={fPin}
				bind:input={inputs.pin}
				inputmode="numeric"
				type="password"
				autocomplete="new-password"
				placeholder="••••"
				error={errors.pin}
			/>
		{/if}
		<Card><Toggle label="Active" bind:checked={fActive} disabled={!owner} /></Card>
		<SelectField
			label="Role"
			bind:value={fRole}
			disabled={!owner}
			options={[
				{ label: 'Cashier', value: 'cashier' },
				{ label: 'Manager', value: 'manager' }
			]}
		/>
		{#if editing && owner}
			<Card>
				<form
					onsubmit={(e) => {
						e.preventDefault();
						changePin();
					}}
				>
					<div class="flex items-start gap-2">
						<div class="min-w-0 flex-1">
							<TextField
								label="Change PIN"
								bind:value={newPin}
								bind:input={inputs.newPin}
								inputmode="numeric"
								type="password"
								autocomplete="new-password"
								placeholder="new PIN"
								error={errors.newPin}
							/>
						</div>
						<!-- pt-6 aligns with the input below the field label -->
						<div class="pt-6">
							<Button variant="tinted" type="submit" disabled={pinSaving}>Update</Button>
						</div>
					</div>
				</form>
			</Card>
			<Button variant="destructive" onclick={remove}>Delete cashier</Button>
		{/if}
	</div>
</BottomSheet>
