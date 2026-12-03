<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import DateRangeBar from '$lib/components/ios/DateRangeBar.svelte';
	import Waterfall from '$lib/components/charts/Waterfall.svelte';
	import Heatmap from '$lib/components/charts/Heatmap.svelte';
	import SalesChart from '$lib/components/charts/SalesChart.svelte';
	import Donut from '$lib/components/charts/Donut.svelte';
	import { baht } from '$lib/format';
	import { isoDay, customRange, MAX_RANGE_DAYS, type Range } from '$lib/dashboard/range';
	import { deltaPct, deltaLabel } from '$lib/dashboard/delta';
	import { loadDashboard, type DashboardData } from '$lib/dashboard/api';
	import { countTo, staggerIn } from '$lib/motion';
	import { onMount } from 'svelte';
	import { env } from '$env/dynamic/public';
	import { bookymanLoginUrl } from '$lib/bookyman';

	// The date pickers are the only range control; both open on today.
	const today = isoDay(new Date());

	let customFrom = $state(today);
	let customTo = $state(today);
	let rangeError = $state('');
	let data = $state<DashboardData | null>(null);
	let loading = $state(true);
	let errored = $state(false);

	// Only the newest range may write `data` (fast date changes).
	let seq = 0;
	async function load(range: Range) {
		const mine = ++seq;
		loading = true;
		errored = false;
		try {
			const d = await loadDashboard(range);
			if (mine === seq) data = d;
		} catch {
			if (mine === seq) errored = true;
		} finally {
			if (mine === seq) loading = false;
		}
	}

	// An invalid range explains itself and leaves the last good data on screen
	// rather than blanking the dashboard mid-edit.
	function reload() {
		const range = customRange(customFrom, customTo);
		if (!range) {
			rangeError =
				!customFrom || !customTo
					? 'Pick a start and end date.'
					: customFrom > customTo
						? 'End date must be on or after the start date.'
						: `Range can't exceed ${MAX_RANGE_DAYS} days.`;
			loading = false;
			errored = false;
			return;
		}
		rangeError = '';
		load(range);
	}

	// Refetch whenever either date changes. Read each dep explicitly so the
	// effect tracks them.
	$effect(() => {
		void customFrom;
		void customTo;
		reload();
	});

	// Warm the bookyman-remote music player on each dashboard visit. It now runs
	// on-prem beside the daemon (always up), so this no longer cold-starts a
	// sleeping Render dyno — it just primes DNS/TLS to the tunnel host. No key:
	// this is only a warm-up, the nav link carries the magic-link login.
	// no-cors: cross-origin GET whose body we never read; errors are ignored so a
	// down player never affects the dashboard.
	onMount(() => {
		const url = bookymanLoginUrl(env.PUBLIC_BOOKYMAN_URL);
		fetch(url, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
	});

	const cur = $derived(data?.compare.current);
	const prev = $derived(data?.compare.previous);
	const kpis = $derived(
		cur && prev
			? [
					{ label: 'Orders', val: String(cur.orders), d: deltaPct(cur.orders, prev.orders) },
					{ label: 'Items', val: String(cur.items), d: deltaPct(cur.items, prev.items) },
					{
						label: 'Avg ticket',
						val: baht(cur.avg_ticket),
						d: deltaPct(cur.avg_ticket, prev.avg_ticket)
					}
				]
			: []
	);
	const netD = $derived(cur && prev ? deltaPct(cur.net_sales, prev.net_sales) : null);
	const tone = (d: number | null) =>
		d === null || !Number.isFinite(d)
			? 'text-[var(--ios-label-secondary)]'
			: d >= 0
				? 'text-[var(--ios-success-text)]'
				: 'text-[var(--ios-red)]';

	// Hero figure counts up from the previously shown value (reduced: instant).
	let heroEl = $state<HTMLElement | null>(null);
	let shownNet = 0;
	$effect(() => {
		const to = cur?.net_sales;
		if (!heroEl || to == null) return;
		const cancel = countTo(heroEl, shownNet, to, baht);
		shownNet = to;
		return cancel;
	});
</script>

<NavBar title="Dashboard" />

<div class="space-y-4 px-4 pt-1 pb-6">
	<DateRangeBar
		bind:from={customFrom}
		bind:to={customTo}
		resetLabel="Today"
		showReset={customFrom !== today || customTo !== today}
		onreset={() => {
			customFrom = today;
			customTo = today;
		}}
		error={rangeError}
	/>

	{#if loading && !data}
		<Skeleton variant="kpi" />
	{:else if errored && !data}
		<EmptyState icon="error" title="Couldn't load data" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={reload}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if data && cur && prev}
		{#if errored}
			<p role="alert" class="px-1 text-sm text-[var(--ios-red)]">
				Couldn't refresh — showing the last loaded data.
			</p>
		{/if}
		<div
			class="space-y-4 transition-opacity duration-150 {loading ? 'opacity-60' : ''}"
			aria-busy={loading}
		>
			<div class="grid grid-cols-3 gap-3 expanded:grid-cols-4">
				<div class="col-span-3 expanded:col-span-1">
					<Card>
						<p class="text-sm text-[var(--ios-label-secondary)]">Net sales</p>
						<!-- Written only by countTo (no Svelte-managed text inside). -->
						<p
							bind:this={heroEl}
							class="mt-1 text-[2rem] leading-tight font-bold text-[var(--ios-label)] tabular-nums"
						></p>
						<p class="mt-0.5 text-sm font-medium {tone(netD)}">{deltaLabel(netD)}</p>
					</Card>
				</div>
				{#each kpis as kpi (kpi.label)}
					<Card>
						<p class="text-xs text-[var(--ios-label-secondary)]">{kpi.label}</p>
						<p
							class="mt-1 truncate text-lg font-bold text-[var(--ios-label)] tabular-nums medium:text-2xl"
						>
							{kpi.val}
						</p>
						<p class="mt-0.5 text-xs font-medium {tone(kpi.d)}">{deltaLabel(kpi.d)}</p>
					</Card>
				{/each}
			</div>

			<div class="grid gap-4 expanded:grid-cols-2" use:staggerIn>
				<Waterfall
					gross={cur.gross}
					discount={cur.discount}
					net={cur.net_sales}
					subsidy={cur.subsidy}
				/>
				<Card>
					<h2 class="mb-2 text-sm font-medium text-[var(--ios-label-secondary)]">
						Sales over time
					</h2>
					{#if data.salesByDay.length === 0}
						<p class="text-[var(--ios-label-secondary)]">No sales in this period.</p>
					{:else}
						<SalesChart points={data.salesByDay} />
					{/if}
				</Card>
				<Card>
					<h2 class="mb-2 text-sm font-medium text-[var(--ios-label-secondary)]">Item mix</h2>
					{#if data.topMenus.length === 0}
						<p class="text-[var(--ios-label-secondary)]">No sales yet.</p>
					{:else}
						<Donut items={data.topMenus} />
					{/if}
				</Card>
				<Heatmap cells={data.heatmap} />
			</div>

			<section aria-labelledby="items-h">
				<h2 id="items-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
					All items
				</h2>
				{#if data.allItems.length === 0}
					<Card><p class="text-[var(--ios-label-secondary)]">No sales yet.</p></Card>
				{:else}
					<Card padded={false}>
						{#each data.allItems as m, i (m.name)}
							<div
								class="flex items-center justify-between gap-3 px-4 py-3 {i <
								data.allItems.length - 1
									? 'border-b border-[var(--ios-separator)]'
									: ''}"
							>
								<span class="min-w-0 truncate text-[var(--ios-label)]">{m.name}</span>
								<span class="shrink-0 text-[var(--ios-label-secondary)] tabular-nums"
									>{m.qty_sold} · {baht(m.revenue)}</span
								>
							</div>
						{/each}
					</Card>
				{/if}
			</section>

			{#if data.subsidies.length > 0}
				<section aria-labelledby="subsidy-h">
					<h2
						id="subsidy-h"
						class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]"
					>
						Subsidy by program
					</h2>
					<Card padded={false}>
						{#each data.subsidies as s, i (s.name)}
							<div
								class="flex items-center justify-between px-4 py-3 {i < data.subsidies.length - 1
									? 'border-b border-[var(--ios-separator)]'
									: ''}"
							>
								<span class="text-[var(--ios-label)]">{s.name}</span>
								<span class="text-[var(--ios-label-secondary)] tabular-nums">{baht(s.amount)}</span>
							</div>
						{/each}
					</Card>
				</section>
			{/if}
		</div>
	{/if}
</div>
