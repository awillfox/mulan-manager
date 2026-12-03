<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import SegmentedLinks from '$lib/components/ios/SegmentedLinks.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import SearchBar from '$lib/components/ios/SearchBar.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Badge from '$lib/components/ios/Badge.svelte';
	import Toggle from '$lib/components/ios/Toggle.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import SegmentedControl from '$lib/components/ios/SegmentedControl.svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { CATALOG } from '$lib/nav';
	import {
		listDiscounts,
		createDiscount,
		updateDiscount,
		deleteDiscount,
		type Discount,
		type DiscountType
	} from '$lib/api/discounts';

	let discounts = $state<Discount[]>([]);
	let loaded = $state(false); // skeleton only before the first successful load
	let errored = $state(false);
	let query = $state('');

	let sheetOpen = $state(false);
	let editingId = $state<number | null>(null);
	let fName = $state('');
	let fType = $state<DiscountType>('fixed');
	let fValue = $state('');
	let fActive = $state(true);
	let fSubsidy = $state(false);
	let saving = $state(false);
	let errors = $state<{ name?: string; value?: string }>({});
	let nameInput = $state<HTMLInputElement | null>(null);
	let valueInput = $state<HTMLInputElement | null>(null);
	let snapshot = '';

	const owner = $derived(isOwner());
	const form = () => JSON.stringify([fName, fType, fValue, fActive, fSubsidy]);
	const dirty = $derived(sheetOpen && owner && form() !== snapshot);

	const filtered = $derived(
		discounts.filter((d) => d.name.toLowerCase().includes(query.toLowerCase()))
	);

	const fmtValue = (d: Discount) =>
		d.discount_type === 'percent' ? `${d.value}%` : `฿${d.value.toFixed(2)}`;

	// Refetches keep the current rows on screen (spec §2.3).
	async function refresh() {
		try {
			discounts = await listDiscounts();
			errored = false;
		} catch (e) {
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}

	function open(d: Discount | null) {
		editingId = d?.id ?? null;
		fName = d?.name ?? '';
		fType = d?.discount_type ?? 'fixed';
		fValue = d ? String(d.value) : '';
		fActive = d?.active ?? true;
		fSubsidy = d?.is_subsidy ?? false;
		errors = {};
		snapshot = form();
		sheetOpen = true;
	}

	async function save() {
		const value = parseFloat(fValue);
		const e: typeof errors = {};
		if (!fName.trim()) e.name = 'Name is required';
		if (Number.isNaN(value) || value < 0) e.value = 'Enter a valid amount';
		else if (fType === 'percent' && value > 100) e.value = 'Percent cannot exceed 100';
		errors = e;
		if (e.name) return nameInput?.focus();
		if (e.value) return valueInput?.focus();
		saving = true;
		const input = {
			name: fName.trim(),
			discount_type: fType,
			value,
			active: fActive,
			is_subsidy: fSubsidy
		};
		try {
			if (editingId === null) await createDiscount(input);
			else await updateDiscount(editingId, input);
			sheetOpen = false;
			await refresh();
			showToast('Saved');
		} catch (err) {
			showToast(errorMessage(err), 'error');
		} finally {
			saving = false;
		}
	}

	async function remove() {
		if (editingId === null) return;
		if (!(await ask({ title: 'Delete this discount?' }))) return;
		try {
			await deleteDiscount(editingId);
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

<NavBar title="Discounts">
	{#snippet trailing()}
		<IconButton icon="add" label="New discount" onclick={() => open(null)} disabled={!owner} />
	{/snippet}
</NavBar>
<SegmentedLinks items={CATALOG} label="Menu sections" />
<OwnerOnlyBanner />

<div class="space-y-3 px-4 pb-6">
	<SearchBar bind:value={query} placeholder="Search discounts" />

	{#if !loaded}
		<Skeleton rows={4} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load discounts" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if filtered.length === 0}
		<EmptyState
			icon={query ? 'search' : 'percent'}
			title={query ? 'No matches' : 'No discounts yet'}
			subtitle={query ? 'Try a different search.' : 'Create your first preset discount.'}
		>
			{#snippet action()}
				{#if !query && owner}<Button onclick={() => open(null)}>Create discount</Button>{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<Card padded={false}>
			<div use:staggerIn>
				{#each filtered as d, i (d.id)}
					<ListRow divider={i < filtered.length - 1} onclick={() => open(d)} chevron>
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium text-[var(--ios-label)]">{d.name}</span>
							{#if !d.active}<Badge>Off</Badge>{/if}
							{#if d.is_subsidy}<Badge tone="info">Subsidy</Badge>{/if}
						</div>
						{#snippet trailing()}
							<span class="text-[var(--ios-label-secondary)] tabular-nums">{fmtValue(d)}</span>
						{/snippet}
					</ListRow>
				{/each}
			</div>
		</Card>
	{/if}
</div>

<BottomSheet
	bind:open={sheetOpen}
	title={editingId === null ? 'New discount' : owner ? 'Edit discount' : 'Discount'}
	closeLabel={owner ? 'Cancel' : 'Close'}
	{dirty}
>
	{#snippet trailing()}
		{#if owner}
			<Button size="sm" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
		{/if}
	{/snippet}
	<div class="space-y-4 pb-2">
		<TextField
			label="Name"
			bind:value={fName}
			bind:input={nameInput}
			placeholder="e.g. Staff 10%"
			error={errors.name}
			disabled={!owner}
		/>
		<div>
			<span class="mb-1 block text-sm text-[var(--ios-label-secondary)]">Type</span>
			<SegmentedControl
				bind:value={fType}
				label="Discount type"
				disabled={!owner}
				options={[
					{ label: 'Fixed (฿)', value: 'fixed' },
					{ label: 'Percent (%)', value: 'percent' }
				]}
			/>
		</div>
		<TextField
			label={fType === 'percent' ? 'Percent off' : 'Baht off'}
			bind:value={fValue}
			bind:input={valueInput}
			inputmode="decimal"
			placeholder={fType === 'percent' ? '10' : '50.00'}
			error={errors.value}
			disabled={!owner}
		/>
		<Card>
			<Toggle label="Active" bind:checked={fActive} disabled={!owner} />
			<div class="my-1 border-t border-[var(--ios-separator)]"></div>
			<Toggle label="Subsidy (sponsor-covered)" bind:checked={fSubsidy} disabled={!owner} />
		</Card>
		{#if editingId !== null && owner}
			<Button variant="destructive" onclick={remove}>Delete discount</Button>
		{/if}
	</div>
</BottomSheet>
