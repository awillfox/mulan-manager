<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import Stepper from '$lib/components/ios/Stepper.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { isOwner } from '$lib/role.svelte';
	import { PARENT } from '$lib/nav';
	import { getDenominations, setDenominations } from '$lib/api/cashdrawer';

	// Denominations in satang (string keys match the backend), largest first.
	const DENOMS: { satang: string; label: string }[] = [
		{ satang: '100000', label: '฿1000' },
		{ satang: '50000', label: '฿500' },
		{ satang: '10000', label: '฿100' },
		{ satang: '5000', label: '฿50' },
		{ satang: '2000', label: '฿20' },
		{ satang: '1000', label: '฿10' },
		{ satang: '500', label: '฿5' },
		{ satang: '200', label: '฿2' },
		{ satang: '100', label: '฿1' }
	];

	let counts = $state<Record<string, number>>({});
	let loaded = $state(false);
	let errored = $state(false);
	let saving = $state(false);
	let snapshot = $state('');

	const owner = $derived(isOwner());
	// Integer satang sum, converted to baht once for display.
	const total = $derived(
		DENOMS.reduce((sum, d) => sum + Number(d.satang) * (counts[d.satang] || 0), 0) / 100
	);
	const dirty = $derived(loaded && JSON.stringify(counts) !== snapshot);

	const fmt = (n: number) =>
		'฿' + n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

	function apply(d: { counts?: Record<string, number> }) {
		const next: Record<string, number> = {};
		for (const { satang } of DENOMS) next[satang] = (d.counts && d.counts[satang]) || 0;
		counts = next;
		snapshot = JSON.stringify(next);
	}

	async function refresh() {
		try {
			apply(await getDenominations());
			errored = false;
		} catch (e) {
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}

	function bump(satang: string, delta: number) {
		counts[satang] = Math.max(0, (counts[satang] || 0) + delta);
	}

	function setCount(satang: string, v: string) {
		counts[satang] = Math.max(0, parseInt(v) || 0);
	}

	async function save() {
		saving = true;
		try {
			apply(await setDenominations(counts));
			showToast('Cash drawer updated');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			saving = false;
		}
	}

	$effect(() => {
		refresh();
	});
</script>

<NavBar title="Cash Drawer" back={PARENT['/drawer']} />
<OwnerOnlyBanner />

<div class="space-y-4 px-4 pt-1 pb-6">
	<p class="px-1 text-sm text-[var(--ios-label-secondary)]">
		Count the bills and coins in the drawer and set how many of each are present.
	</p>

	{#if !loaded}
		<Skeleton rows={9} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load the drawer" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else}
		<Card padded={false}>
			{#each DENOMS as d, i (d.satang)}
				<div
					class="flex items-center justify-between gap-3 px-4 py-2 {i < DENOMS.length - 1
						? 'border-b border-[var(--ios-separator)]'
						: ''}"
				>
					<span id="denom-{d.satang}" class="w-16 font-medium text-[var(--ios-label)] tabular-nums"
						>{d.label}</span
					>
					<Stepper
						label="{d.label} count"
						canDec={owner && (counts[d.satang] || 0) > 0}
						canInc={owner}
						ondec={() => bump(d.satang, -1)}
						oninc={() => bump(d.satang, 1)}
					>
						<input
							type="number"
							min="0"
							inputmode="numeric"
							aria-labelledby="denom-{d.satang}"
							disabled={!owner}
							value={counts[d.satang] || 0}
							oninput={(e) => setCount(d.satang, e.currentTarget.value)}
							class="h-11 w-16 rounded-lg border-0 bg-[var(--ios-fill)] text-center text-lg font-semibold text-[var(--ios-label)] tabular-nums focus:ring-2 focus:ring-[var(--ios-blue)] disabled:opacity-70"
						/>
					</Stepper>
				</div>
			{/each}
		</Card>
	{/if}
</div>

{#if loaded && !errored}
	<!-- Total stays visible while counting (spec §4); Save sits next to it. -->
	<div
		class="sticky bottom-[calc(var(--tab-h)+env(safe-area-inset-bottom))] z-20 border-t border-[var(--ios-separator)] bg-[var(--ios-nav-blur)] px-4 py-3 backdrop-blur-xl expanded:bottom-0"
		style="-webkit-backdrop-filter: blur(20px)"
	>
		<div class="flex items-center justify-between gap-3">
			<div role="status">
				<p class="text-xs text-[var(--ios-label-secondary)]">
					Total in drawer{dirty ? ' · unsaved' : ''}
				</p>
				<p class="text-xl font-semibold text-[var(--ios-label)] tabular-nums">{fmt(total)}</p>
			</div>
			{#if owner}
				<Button onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save drawer'}</Button>
			{/if}
		</div>
	</div>
{/if}
