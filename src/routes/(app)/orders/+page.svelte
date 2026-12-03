<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import Badge from '$lib/components/ios/Badge.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import SegmentedControl from '$lib/components/ios/SegmentedControl.svelte';
	import DateRangeBar from '$lib/components/ios/DateRangeBar.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { baht } from '$lib/format';
	import { presetRange, customRange, MAX_RANGE_DAYS } from '$lib/dashboard/range';
	import { listOrders, listAllOrders, type OrderRow } from '$lib/api/reports';
	import { exportOrdersXlsx } from '$lib/export/ordersXlsx';
	import VoidSheet from '$lib/components/VoidSheet.svelte';
	import { isOwner } from '$lib/role.svelte';
	import { SvelteSet } from 'svelte/reactivity';

	const PAGE = 100;

	let voidOpen = $state(false);
	let voidTarget = $state<OrderRow | null>(null);

	const statuses = [
		{ label: 'Paid', value: 'paid' },
		{ label: 'All', value: '' },
		{ label: 'Open', value: 'open' },
		{ label: 'Held', value: 'held' },
		{ label: 'Voided', value: 'voided' }
	];

	// The date pickers are the only range control; they open on the last 7 days,
	// which is also what the backend defaults to when from/to are omitted
	// (../mulan/internal/report/http/handler.go).
	const initial = presetRange('7d', new Date());

	let status = $state('paid');
	let customFrom = $state(initial.from);
	let customTo = $state(initial.to);
	let rangeError = $state('');

	let orders = $state<OrderRow[]>([]);
	let total = $state(0);
	let loading = $state(true);
	let loadingMore = $state(false);
	let errored = $state(false);
	// Codes of orders whose detail row is open. Multiple stay open independently;
	// clicking another order does not collapse the others.
	const expanded = new SvelteSet<string>();

	// /api/reports/* is owner-only on the backend; staff get an explanation
	// instead of a 403 toast.
	const owner = $derived(isOwner());

	// null while the picked window is unusable; the message explains why.
	const range = $derived(customRange(customFrom, customTo));

	function rangeMessage(): string {
		if (!customFrom || !customTo) return 'Pick a start and end date.';
		if (customFrom > customTo) return 'End date must be on or after the start date.';
		return `Range can't exceed ${MAX_RANGE_DAYS} days.`;
	}

	// Only the newest reset load may write the list (fast filter changes).
	let seq = 0;
	async function load(reset = true) {
		if (!range) {
			rangeError = rangeMessage();
			loading = false;
			loadingMore = false;
			return;
		}
		rangeError = '';
		const mine = reset ? ++seq : seq;
		if (reset) {
			loading = true;
			errored = false;
			expanded.clear();
		} else {
			loadingMore = true;
		}
		try {
			const { from, to } = range;
			const offset = reset ? 0 : orders.length;
			const page = await listOrders({ from, to, status: status || undefined, limit: PAGE, offset });
			if (mine !== seq) return;
			orders = reset ? page.orders : [...orders, ...page.orders];
			total = page.total;
		} catch (e) {
			if (mine !== seq) return;
			if (reset) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			if (mine === seq) {
				loading = false;
				loadingMore = false;
			}
		}
	}

	function toggle(code: string) {
		if (expanded.has(code)) expanded.delete(code);
		else expanded.add(code);
	}

	function expandAll() {
		for (const o of orders) expanded.add(o.code);
	}

	function collapseAll() {
		expanded.clear();
	}

	function openVoid(o: OrderRow) {
		voidTarget = o;
		voidOpen = true;
	}

	let exporting = $state(false);

	async function exportXlsx() {
		if (!range) {
			showToast(rangeMessage(), 'error');
			return;
		}
		exporting = true;
		try {
			const { from, to } = range;
			const all = await listAllOrders({ from, to, status: status || undefined });
			const name = `orders-${from}-to-${to}${status ? '-' + status : ''}.xlsx`;
			await exportOrdersXlsx(all, name);
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			exporting = false;
		}
	}

	const dt = (iso: string) =>
		new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });

	const tone = (s: string) =>
		s === 'paid' ? 'success' : s === 'voided' ? 'danger' : s === 'open' ? 'info' : 'neutral';

	// Refetch whenever a filter changes. Read each dep explicitly so the effect
	// tracks them.
	$effect(() => {
		void status;
		void range;
		if (owner) load(true);
	});
</script>

<NavBar title="Orders">
	{#snippet trailing()}
		{#if owner}
			<IconButton
				icon="table_view"
				label={exporting ? 'Exporting…' : 'Export .xlsx'}
				disabled={exporting || orders.length === 0}
				onclick={exportXlsx}
			/>
		{/if}
	{/snippet}
</NavBar>

{#snippet detail(o: OrderRow)}
	<div class="space-y-2 text-sm">
		{#if o.member_name || o.member_phone}
			<p class="flex items-center gap-1.5 text-[var(--ios-label-secondary)]">
				<Icon name="person" size={16} />
				{o.member_name}
				{o.member_phone} · {o.points_earned} pts
			</p>
		{/if}
		{#each o.line_items as li, li_i (li_i)}
			<div>
				<div class="flex justify-between gap-3">
					<span class="text-[var(--ios-label)]">
						{li.qty - (li.voided_qty ?? 0)}× {li.name}{li.base_option_name
							? ` (${li.base_option_name})`
							: ''}
						{#if (li.voided_qty ?? 0) > 0}<span class="text-[var(--ios-red)] line-through">
								voided ×{li.voided_qty ?? 0}</span
							>{/if}
					</span>
					<span class="shrink-0 text-[var(--ios-label-secondary)] tabular-nums"
						>{baht(li.price)}</span
					>
				</div>
				{#each li.options as op, op_i (op_i)}
					<div class="flex justify-between gap-3 pl-4 text-[var(--ios-label-secondary)]">
						<span>+ {op.name}</span><span class="tabular-nums">{baht(op.price_delta)}</span>
					</div>
				{/each}
			</div>
		{/each}
		{#each o.discounts as d, d_i (d_i)}
			<div class="flex justify-between gap-3 text-[var(--ios-label-secondary)]">
				<span>{d.is_subsidy ? 'Subsidy' : 'Discount'}: {d.name}</span>
				<span class="tabular-nums">{baht(d.amount)}</span>
			</div>
		{/each}
		{#each o.voids ?? [] as v, v_i (v_i)}
			<div
				class="rounded-lg border border-[var(--ios-separator)] p-2 text-[var(--ios-label-secondary)]"
			>
				<div class="flex justify-between gap-3">
					<span class="text-[var(--ios-red)]"
						>Void ({v.kind}) · {v.reason_label}{v.reason_text ? ` — ${v.reason_text}` : ''}</span
					>
					<span class="tabular-nums">−{baht(v.refund_amount)}</span>
				</div>
				<p>
					{dt(v.created_at)} · {v.actor_name} ({v.actor_type}){v.points_reversed
						? ` · −${v.points_reversed} pts`
						: ''}
				</p>
				{#each v.items as vi, vi_i (vi_i)}<p class="pl-3">{vi.qty}× {vi.name}</p>{/each}
			</div>
		{/each}
	</div>
{/snippet}

<div class="space-y-4 px-4 pt-1 pb-6">
	{#if !owner}
		<EmptyState
			icon="lock"
			title="Owner only"
			subtitle="Only the owner can view orders and sales reports."
		/>
	{:else}
		<SegmentedControl options={statuses} bind:value={status} />
		<DateRangeBar
			bind:from={customFrom}
			bind:to={customTo}
			resetLabel="Last 7D"
			showReset={customFrom !== initial.from || customTo !== initial.to}
			onreset={() => {
				customFrom = initial.from;
				customTo = initial.to;
			}}
			error={rangeError}
		/>

		{#if loading && orders.length === 0}
			<Skeleton rows={6} />
		{:else if errored}
			<EmptyState icon="error" title="Couldn't load orders" subtitle="Try again later.">
				{#snippet action()}<Button variant="tinted" onclick={() => load(true)}>Try again</Button
					>{/snippet}
			</EmptyState>
		{:else if orders.length === 0}
			<EmptyState icon="receipt_long" title="No orders" subtitle="No orders in this range." />
		{:else}
			<div
				class="space-y-3 transition-opacity duration-150 {loading ? 'opacity-60' : ''}"
				aria-busy={loading}
			>
				<div class="flex items-center justify-between gap-3 px-1">
					<p class="text-xs text-[var(--ios-label-secondary)]" role="status">
						{orders.length} of {total}
					</p>
					<div class="flex items-center">
						<IconButton icon="unfold_more" label="Expand all" onclick={expandAll} />
						<IconButton
							icon="unfold_less"
							label="Collapse all"
							disabled={expanded.size === 0}
							onclick={collapseAll}
						/>
					</div>
				</div>

				<!-- Compact / medium: one card per order. -->
				<ul class="space-y-2 expanded:hidden">
					{#each orders as o (o.code)}
						{@const open = expanded.has(o.code)}
						<li class="overflow-hidden rounded-2xl bg-[var(--ios-card)]">
							<button
								type="button"
								aria-expanded={open}
								onclick={() => toggle(o.code)}
								class="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-[var(--ios-fill)]"
							>
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2">
										<span class="font-mono text-sm text-[var(--ios-label)]">{o.code}</span>
										<Badge tone={tone(o.status)}>{o.status}</Badge>
									</div>
									<p class="mt-0.5 text-xs text-[var(--ios-label-secondary)]">
										{dt(o.created_at)} · {o.qty}
										{o.qty === 1 ? 'item' : 'items'}
									</p>
								</div>
								<div class="text-right">
									<p class="font-semibold text-[var(--ios-label)] tabular-nums">{baht(o.net)}</p>
									{#if o.discount || o.subsidy}
										<p class="text-xs text-[var(--ios-label-secondary)] tabular-nums">
											gross {baht(o.gross)}
										</p>
									{/if}
								</div>
								<Icon
									name="keyboard_arrow_down"
									size={20}
									class="mt-0.5 shrink-0 text-[var(--ios-label-secondary)] transition-transform {open
										? 'rotate-180'
										: ''}"
								/>
							</button>
							{#if open}
								<div class="space-y-3 border-t border-[var(--ios-separator)] px-4 py-3">
									<dl class="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
										<dt class="text-[var(--ios-label-secondary)]">Paid at</dt>
										<dd class="text-right text-[var(--ios-label)]">
											{o.paid_at ? dt(o.paid_at) : '—'}
										</dd>
										<dt class="text-[var(--ios-label-secondary)]">Gross</dt>
										<dd class="text-right text-[var(--ios-label)] tabular-nums">{baht(o.gross)}</dd>
										<dt class="text-[var(--ios-label-secondary)]">Discount</dt>
										<dd class="text-right text-[var(--ios-label)] tabular-nums">
											{baht(o.discount)}
										</dd>
										<dt class="text-[var(--ios-label-secondary)]">Subsidy</dt>
										<dd class="text-right text-[var(--ios-label)] tabular-nums">
											{baht(o.subsidy)}
										</dd>
									</dl>
									{@render detail(o)}
									{#if o.status === 'paid'}
										<div class="grid">
											<Button variant="destructive" onclick={() => openVoid(o)}>Void…</Button>
										</div>
									{/if}
								</div>
							{/if}
						</li>
					{/each}
				</ul>

				<!-- Expanded: the full table. -->
				<div class="hidden expanded:block">
					<Card padded={false}>
						<div class="overflow-x-auto">
							<table class="w-full min-w-[880px] text-sm">
								<thead>
									<tr
										class="border-b border-[var(--ios-separator)] text-left text-xs text-[var(--ios-label-secondary)]"
									>
										<th class="px-3 py-2 font-medium">Created</th>
										<th class="px-3 py-2 font-medium">Paid at</th>
										<th class="px-3 py-2 font-medium">Code</th>
										<th class="px-3 py-2 font-medium">Status</th>
										<th class="px-3 py-2 text-right font-medium">Items</th>
										<th class="px-3 py-2 text-right font-medium">Gross</th>
										<th class="px-3 py-2 text-right font-medium">Discount</th>
										<th class="px-3 py-2 text-right font-medium">Subsidy</th>
										<th class="px-3 py-2 text-right font-medium">Net</th>
										<th class="px-3 py-2 text-center font-medium">Actions</th>
									</tr>
								</thead>
								<tbody>
									{#each orders as o (o.code)}
										{@const open = expanded.has(o.code)}
										<tr
											class="cursor-pointer border-b border-[var(--ios-separator)] hover:bg-[var(--ios-fill)]"
											onclick={() => toggle(o.code)}
										>
											<td class="px-3 py-2 whitespace-nowrap text-[var(--ios-label)]"
												>{dt(o.created_at)}</td
											>
											<td class="px-3 py-2 whitespace-nowrap text-[var(--ios-label)]"
												>{o.paid_at ? dt(o.paid_at) : '—'}</td
											>
											<td class="px-3 py-2">
												<!-- Keyboard/screen-reader handle for the row toggle. -->
												<button
													type="button"
													aria-expanded={open}
													class="inline-flex min-h-11 items-center gap-1 font-mono text-[var(--ios-label)]"
													onclick={(e) => {
														e.stopPropagation();
														toggle(o.code);
													}}
												>
													<Icon
														name="keyboard_arrow_down"
														size={18}
														class="text-[var(--ios-label-secondary)] transition-transform {open
															? 'rotate-180'
															: ''}"
													/>{o.code}
												</button>
											</td>
											<td class="px-3 py-2"><Badge tone={tone(o.status)}>{o.status}</Badge></td>
											<td class="px-3 py-2 text-right text-[var(--ios-label)] tabular-nums"
												>{o.qty}</td
											>
											<td class="px-3 py-2 text-right text-[var(--ios-label)] tabular-nums"
												>{baht(o.gross)}</td
											>
											<td
												class="px-3 py-2 text-right text-[var(--ios-label-secondary)] tabular-nums"
												>{baht(o.discount)}</td
											>
											<td
												class="px-3 py-2 text-right text-[var(--ios-label-secondary)] tabular-nums"
												>{baht(o.subsidy)}</td
											>
											<td
												class="px-3 py-2 text-right font-semibold text-[var(--ios-label)] tabular-nums"
												>{baht(o.net)}</td
											>
											<td class="px-3 py-1 text-center">
												{#if o.status === 'paid'}
													<!-- stopPropagation keeps the row from toggling. -->
													<div
														class="inline-block"
														role="presentation"
														onclick={(e) => e.stopPropagation()}
													>
														<Button variant="destructive" size="sm" onclick={() => openVoid(o)}
															>Void…</Button
														>
													</div>
												{/if}
											</td>
										</tr>
										{#if open}
											<tr class="border-b border-[var(--ios-separator)] bg-[var(--ios-fill)]">
												<td colspan="10" class="px-4 py-3">{@render detail(o)}</td>
											</tr>
										{/if}
									{/each}
								</tbody>
							</table>
						</div>
					</Card>
				</div>

				{#if orders.length < total}
					<div class="grid">
						<Button variant="tinted" disabled={loadingMore} onclick={() => load(false)}>
							{loadingMore ? 'Loading…' : 'Load more'}
						</Button>
					</div>
				{/if}
			</div>
		{/if}
	{/if}
</div>

<VoidSheet bind:open={voidOpen} order={voidTarget} onDone={() => load(true)} />
