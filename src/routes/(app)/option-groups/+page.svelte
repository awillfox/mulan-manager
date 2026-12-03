<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import SegmentedLinks from '$lib/components/ios/SegmentedLinks.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import SelectField from '$lib/components/ios/SelectField.svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { CATALOG } from '$lib/nav';
	import {
		listOptionGroups,
		createOptionGroup,
		updateOptionGroup,
		deleteOptionGroup,
		createOption,
		updateOption,
		deleteOption,
		SELECTION_MODES,
		type OptionGroup,
		type SelectionMode
	} from '$lib/api/optionGroups';

	let groups = $state<OptionGroup[]>([]);
	let loaded = $state(false);
	let errored = $state(false);
	let sheetOpen = $state(false);
	let editing = $state<OptionGroup | null>(null);
	let fName = $state('');
	let fMode = $state<SelectionMode>('single_required');
	type Row = { id?: number; name: string; delta: string };
	let rows = $state<Row[]>([]);
	let saving = $state(false);
	let nameError = $state('');
	let nameInput = $state<HTMLInputElement | null>(null);
	let snapshot = '';

	const owner = $derived(isOwner());
	const form = () => JSON.stringify([fName, fMode, rows]);
	const dirty = $derived(sheetOpen && owner && form() !== snapshot);
	const modeLabel = (m: SelectionMode) => SELECTION_MODES.find((x) => x.value === m)?.label ?? m;

	async function refresh() {
		try {
			groups = await listOptionGroups();
			errored = false;
		} catch (e) {
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}
	function open(g: OptionGroup | null) {
		editing = g;
		fName = g?.name ?? '';
		fMode = g?.selection_mode ?? 'single_required';
		rows = g
			? g.options.map((o) => ({ id: o.id, name: o.name, delta: String(o.price_delta) }))
			: [];
		if (rows.length === 0) rows = [{ name: '', delta: '' }];
		nameError = '';
		snapshot = form();
		sheetOpen = true;
	}
	function addRow() {
		rows.push({ name: '', delta: '' });
	}
	function removeRow(i: number) {
		rows.splice(i, 1);
	}

	async function save() {
		nameError = fName.trim() ? '' : 'Name is required';
		if (nameError) return nameInput?.focus();
		saving = true;
		try {
			let groupId: number;
			if (editing) {
				await updateOptionGroup(editing.id, fName.trim(), fMode);
				groupId = editing.id;
			} else {
				const g = await createOptionGroup(fName.trim(), fMode);
				groupId = g.id;
				// A retry after a failed option write must update this group, not create another.
				editing = g;
			}

			const before = (editing?.options ?? []).map((o) => o.id!).filter((id) => id != null);
			const keep: number[] = [];
			for (let i = 0; i < rows.length; i++) {
				const r = rows[i];
				if (!r.name.trim()) continue;
				const payload = {
					name: r.name.trim(),
					price_delta: parseFloat(r.delta) || 0,
					sort_order: i
				};
				if (r.id) {
					keep.push(r.id);
					await updateOption(r.id, payload);
				} else {
					// Remember the id so a retry updates instead of duplicating.
					r.id = (await createOption(groupId, payload))?.id;
				}
			}
			for (const id of before) if (!keep.includes(id)) await deleteOption(id);

			sheetOpen = false;
			await refresh();
			showToast('Saved');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			saving = false;
		}
	}
	async function remove() {
		if (!editing) return;
		if (
			!(await ask({
				title: 'Delete this group?',
				message: 'Isolated copies on menus are orphaned.'
			}))
		)
			return;
		try {
			await deleteOptionGroup(editing.id);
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

	const rowInput =
		'h-11 min-w-0 rounded-xl bg-[var(--ios-fill)] px-3 text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)] disabled:opacity-70';
</script>

<NavBar title="Option Groups">
	{#snippet trailing()}
		<IconButton icon="add" label="New option group" onclick={() => open(null)} disabled={!owner} />
	{/snippet}
</NavBar>
<SegmentedLinks items={CATALOG} label="Menu sections" />
<OwnerOnlyBanner />

<div class="space-y-3 px-4 pt-1 pb-6">
	{#if !loaded}
		<Skeleton rows={3} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load option groups" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if groups.length === 0}
		<EmptyState
			icon="tune"
			title="No option groups"
			subtitle="Create reusable add-on groups for menus."
		>
			{#snippet action()}
				{#if owner}<Button onclick={() => open(null)}>Create group</Button>{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<Card padded={false}>
			<div use:staggerIn>
				{#each groups as g, i (g.id)}
					<ListRow divider={i < groups.length - 1} onclick={() => open(g)} chevron>
						<div class="font-medium text-[var(--ios-label)]">{g.name}</div>
						<div class="text-sm text-[var(--ios-label-secondary)]">
							{modeLabel(g.selection_mode)} • {g.options.length} options
						</div>
					</ListRow>
				{/each}
			</div>
		</Card>
	{/if}
</div>

<BottomSheet
	bind:open={sheetOpen}
	title={editing ? (owner ? 'Edit group' : 'Group') : 'New group'}
	closeLabel={owner ? 'Cancel' : 'Close'}
	{dirty}
>
	{#snippet trailing()}
		{#if owner}
			<Button size="sm" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
		{/if}
	{/snippet}
	<div class="space-y-5 pb-2">
		<TextField
			label="Name"
			bind:value={fName}
			bind:input={nameInput}
			placeholder="e.g. Sweetness"
			error={nameError}
			disabled={!owner}
		/>
		<SelectField
			label="Selection"
			bind:value={fMode}
			options={SELECTION_MODES.map((m) => ({ label: m.label, value: m.value }))}
			disabled={!owner}
		/>
		<section aria-labelledby="opts-h">
			<h3 id="opts-h" class="mb-1 text-sm text-[var(--ios-label-secondary)]">
				Options (name · ฿ delta)
			</h3>
			<div class="space-y-2">
				{#each rows as row, i (i)}
					<div class="flex items-center gap-2">
						<input
							bind:value={row.name}
							aria-label="Option {i + 1} name"
							placeholder="Option"
							disabled={!owner}
							class="{rowInput} flex-1"
						/>
						<input
							bind:value={row.delta}
							aria-label="Option {i + 1} price change"
							inputmode="decimal"
							placeholder="0.00"
							disabled={!owner}
							class="{rowInput} w-24"
						/>
						{#if owner}
							<IconButton
								icon="do_not_disturb_on"
								label="Remove option {i + 1}"
								tone="destructive"
								onclick={() => removeRow(i)}
							/>
						{/if}
					</div>
				{/each}
			</div>
			{#if owner}
				<div class="mt-1 flex">
					<Button variant="plain" size="sm" onclick={addRow}>
						<Icon name="add" size={20} />Add option
					</Button>
				</div>
			{/if}
		</section>
		{#if editing && owner}
			<Button variant="destructive" onclick={remove}>Delete group</Button>
		{/if}
	</div>
</BottomSheet>
