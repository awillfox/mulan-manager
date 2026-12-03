<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import SearchBar from '$lib/components/ios/SearchBar.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import Spinner from '$lib/components/ios/Spinner.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import {
		listMembers,
		memberOrders,
		createMember,
		updateMember,
		deleteMember,
		type Member,
		type MemberOrder
	} from '$lib/api/members';

	let members = $state<Member[]>([]);
	let loaded = $state(false);
	let errored = $state(false);
	let searching = $state(false);
	let query = $state('');
	let editOpen = $state(false);
	let detailOpen = $state(false);
	let selected = $state<Member | null>(null);
	let orders = $state<MemberOrder[]>([]);
	let ordersLoading = $state(false);
	let fPhone = $state('');
	let fName = $state('');
	let saving = $state(false);
	let phoneError = $state('');
	let phoneInput = $state<HTMLInputElement | null>(null);
	let snapshot = '';

	const owner = $derived(isOwner());
	const form = () => JSON.stringify([fPhone, fName]);
	const dirty = $derived(editOpen && owner && form() !== snapshot);
	const baht = (n: number) => '฿' + n.toFixed(2);

	// Only the newest request may write `members`: with typing + debounce,
	// an older, slower search must not overwrite a newer one.
	let seq = 0;
	async function refresh() {
		const mine = ++seq;
		searching = true;
		try {
			const rows = await listMembers(query);
			if (mine !== seq) return;
			members = rows;
			errored = false;
		} catch (e) {
			if (mine !== seq) return;
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			if (mine === seq) {
				loaded = true;
				searching = false;
			}
		}
	}
	function openEditor(m: Member | null) {
		selected = m;
		fPhone = m?.phone ?? '';
		fName = m?.name ?? '';
		phoneError = '';
		snapshot = form();
		detailOpen = false;
		editOpen = true;
	}
	async function openDetail(m: Member) {
		selected = m;
		detailOpen = true;
		orders = [];
		ordersLoading = true;
		try {
			orders = await memberOrders(m.id);
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			ordersLoading = false;
		}
	}
	async function save() {
		phoneError = fPhone.trim() ? '' : 'Phone is required';
		if (phoneError) return phoneInput?.focus();
		saving = true;
		try {
			if (selected) await updateMember(selected.id, fPhone.trim(), fName.trim());
			else await createMember(fPhone.trim(), fName.trim());
			editOpen = false;
			await refresh();
			showToast('Saved');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			saving = false;
		}
	}
	async function remove() {
		if (!selected) return;
		if (!(await ask({ title: 'Delete this member?', message: 'Past orders are kept.' }))) return;
		try {
			await deleteMember(selected.id);
			detailOpen = false;
			editOpen = false;
			await refresh();
			showToast('Deleted');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}

	// Search: first load immediately, then reload 250 ms after typing stops.
	let firstRun = true;
	$effect(() => {
		void query;
		if (firstRun) {
			firstRun = false;
			refresh();
			return;
		}
		const t = setTimeout(refresh, 250);
		return () => clearTimeout(t);
	});
</script>

<NavBar title="Members">
	{#snippet trailing()}
		<IconButton icon="add" label="New member" onclick={() => openEditor(null)} disabled={!owner} />
	{/snippet}
</NavBar>
<OwnerOnlyBanner />

<div class="space-y-3 px-4 pt-1 pb-6">
	<div class="relative">
		<SearchBar bind:value={query} placeholder="Search name or phone" />
		{#if searching && loaded}
			<span class="sr-only" role="status">Searching…</span>
		{/if}
	</div>
	{#if !loaded}
		<Skeleton rows={5} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load members" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if members.length === 0}
		<EmptyState
			icon={query ? 'search' : 'group'}
			title={query ? 'No matches' : 'No members'}
			subtitle={query ? 'Try another search.' : 'Add your first member.'}
		>
			{#snippet action()}
				{#if !query && owner}<Button onclick={() => openEditor(null)}>Add member</Button>{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<!-- Rows stay visible (dimmed) while a new search is in flight. -->
		<div class="transition-opacity duration-150 {searching ? 'opacity-60' : ''}">
			<Card padded={false}>
				<div use:staggerIn>
					{#each members as m, i (m.id)}
						<ListRow divider={i < members.length - 1} onclick={() => openDetail(m)} chevron>
							<div class="font-medium text-[var(--ios-label)]">{m.name || '(no name)'}</div>
							<div class="text-sm text-[var(--ios-label-secondary)] tabular-nums">{m.phone}</div>
							{#snippet trailing()}
								<span class="text-[var(--ios-label-secondary)] tabular-nums">{m.points} pts</span>
							{/snippet}
						</ListRow>
					{/each}
				</div>
			</Card>
		</div>
	{/if}
</div>

<BottomSheet bind:open={detailOpen} title={selected?.name || selected?.phone} closeLabel="Close">
	{#snippet trailing()}
		{#if owner}
			<Button size="sm" variant="plain" onclick={() => selected && openEditor(selected)}
				>Edit</Button
			>
		{/if}
	{/snippet}
	<div class="space-y-5 pb-2">
		<Card>
			<div class="flex items-center justify-between">
				<span class="text-[var(--ios-label-secondary)]">Points</span>
				<span class="text-2xl font-bold text-[var(--ios-label)] tabular-nums"
					>{selected?.points ?? 0}</span
				>
			</div>
		</Card>
		<section aria-labelledby="hist-h">
			<h3 id="hist-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Order history
			</h3>
			{#if ordersLoading}
				<Spinner />
			{:else if orders.length === 0}
				<Card><p class="text-[var(--ios-label-secondary)]">No paid orders yet.</p></Card>
			{:else}
				<Card padded={false}>
					{#each orders as o, i (o.code)}
						<div
							class="flex items-center justify-between px-4 py-3 {i < orders.length - 1
								? 'border-b border-[var(--ios-separator)]'
								: ''}"
						>
							<span class="text-[var(--ios-label)]">{o.code}</span>
							<span class="text-[var(--ios-label-secondary)] tabular-nums"
								>+{o.points_earned} · {baht(o.subtotal)}</span
							>
						</div>
					{/each}
				</Card>
			{/if}
		</section>
		{#if owner}
			<Button variant="destructive" onclick={remove}>Delete member</Button>
		{/if}
	</div>
</BottomSheet>

<BottomSheet bind:open={editOpen} title={selected ? 'Edit member' : 'New member'} {dirty}>
	{#snippet trailing()}
		<Button size="sm" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
	{/snippet}
	<div class="space-y-5 pb-2">
		<TextField
			label="Phone"
			bind:value={fPhone}
			bind:input={phoneInput}
			inputmode="numeric"
			placeholder="0812345678"
			autocomplete="off"
			error={phoneError}
		/>
		<TextField label="Name" bind:value={fName} placeholder="optional" autocomplete="off" />
	</div>
</BottomSheet>
