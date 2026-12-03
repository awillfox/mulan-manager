<script lang="ts">
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Toggle from '$lib/components/ios/Toggle.svelte';
	import Stepper from '$lib/components/ios/Stepper.svelte';
	import SelectField from '$lib/components/ios/SelectField.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { baht } from '$lib/format';
	import type { OrderRow } from '$lib/api/reports';
	import {
		listVoidReasons,
		previewVoid,
		voidOrder,
		buildVoidReq,
		reasonValid,
		breakdownLines,
		OTHER,
		type VoidReason,
		type VoidRes
	} from '$lib/api/voids';

	let {
		open = $bindable(false),
		order,
		onDone
	}: { open?: boolean; order: OrderRow | null; onDone: () => void } = $props();

	let reasons = $state<VoidReason[]>([]);
	let whole = $state(false);
	let qtys = $state<Record<number, number>>({});
	let reason = $state('');
	let text = $state('');
	let preview = $state<VoidRes | null>(null);
	let previewError = $state('');
	let busy = $state(false);
	let previewLoading = $state(false);

	const remaining = (li: { qty: number; voided_qty: number }) => li.qty - (li.voided_qty ?? 0);

	// Reset the form each time the sheet opens on an order. Reads only open
	// and order, so loading the reasons below can't re-run it and wipe input.
	$effect(() => {
		if (!open || !order) return;
		whole = false;
		qtys = Object.fromEntries(order.line_items.map((li) => [li.id, 0]));
		reason = '';
		text = '';
		preview = null;
		previewError = '';
	});

	$effect(() => {
		if (!open || reasons.length > 0) return;
		listVoidReasons()
			.then((r) => (reasons = r))
			.catch((e) => showToast(errorMessage(e), 'error'));
	});

	$effect(() => {
		if (whole && order)
			qtys = Object.fromEntries(order.line_items.map((li) => [li.id, remaining(li)]));
	});

	const anySelected = $derived(whole || Object.values(qtys).some((n) => n > 0));
	const canSubmit = $derived(
		anySelected &&
			reasonValid(reason, text) &&
			!busy &&
			!previewError &&
			preview !== null &&
			!previewLoading
	);

	// Any input → closing the sheet asks "Discard changes?" first.
	const dirty = $derived(anySelected || reason !== '' || text !== '');
	const reasonOptions = $derived(reasons.map((r) => ({ label: r.label, value: r.code })));
	// Says why Confirm is unavailable instead of a silent disabled button.
	const blocker = $derived(
		!anySelected
			? 'Choose what to void.'
			: !reasonValid(reason, text)
				? reason === OTHER
					? 'Describe the reason.'
					: 'Choose a reason.'
				: ''
	);

	// Live refund preview, debounced. The preview runs the real void in a
	// rolled-back transaction, so the amount shown is the amount voided.
	let timer: ReturnType<typeof setTimeout> | undefined;
	// Request sequence token: a late response (or rejection) from an older
	// selection/order must not overwrite the current selection's preview.
	let reqSeq = 0;
	$effect(() => {
		// Reason is not needed for a preview; leaving it out means typing the
		// reason text doesn't fire a request per keystroke.
		const req = buildVoidReq(whole, qtys, '', '');
		if (!open || !order || !anySelected) {
			reqSeq++; // drop any in-flight result
			previewLoading = false;
			preview = null;
			previewError = '';
			return;
		}
		clearTimeout(timer);
		const code = order.code;
		const seq = ++reqSeq;
		previewLoading = true;
		preview = null;
		previewError = '';
		timer = setTimeout(() => {
			previewVoid(code, req)
				.then((r) => {
					if (seq !== reqSeq) return;
					preview = r;
					previewError = '';
					previewLoading = false;
				})
				.catch((e) => {
					if (seq !== reqSeq) return;
					preview = null;
					previewError = (e as Error).message;
					previewLoading = false;
				});
		}, 300);
		return () => {
			clearTimeout(timer);
			reqSeq++;
		};
	});

	function step(id: number, delta: number, max: number) {
		const next = Math.min(max, Math.max(0, (qtys[id] ?? 0) + delta));
		qtys = { ...qtys, [id]: next };
	}

	async function confirm() {
		if (!order || !canSubmit) return;
		busy = true;
		try {
			const r = await voidOrder(order.code, buildVoidReq(whole, qtys, reason, text));
			showToast(
				r.manual_refund
					? `Voided — refund ${baht(r.refund_amount)} manually`
					: `Voided — hand back ${baht(r.refund_amount)}`,
				'info'
			);
			open = false;
			onDone();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			busy = false;
		}
	}
</script>

<BottomSheet bind:open title={order ? `Void ${order.code}` : 'Void'} {dirty}>
	{#if order}
		<div class="space-y-5 px-5 pb-6 text-sm">
			<Toggle label="Void whole order" bind:checked={whole} />

			<section aria-label="Items to void" class="space-y-1">
				{#each order.line_items as li (li.id)}
					{@const max = remaining(li)}
					{@const n = qtys[li.id] ?? 0}
					<div class="flex items-center justify-between gap-3" class:opacity-50={max === 0}>
						<span class="min-w-0 text-[var(--ios-label)]">
							{li.name}{li.base_option_name ? ` (${li.base_option_name})` : ''}
							<span class="block text-xs text-[var(--ios-label-secondary)]">{max} left</span>
						</span>
						<Stepper
							label="{li.name} void quantity"
							canDec={!whole && max > 0 && n > 0}
							canInc={!whole && max > 0 && n < max}
							ondec={() => step(li.id, -1, max)}
							oninc={() => step(li.id, 1, max)}
						>
							<span class="w-8 text-center text-base font-semibold tabular-nums" aria-live="polite"
								>{n}</span
							>
						</Stepper>
					</div>
				{/each}
			</section>

			<SelectField
				label="เหตุผล (Reason)"
				bind:value={reason}
				options={reasonOptions}
				placeholder="— เลือกเหตุผล —"
			/>
			{#if reason === OTHER}
				<label class="block">
					<span class="sr-only">Other reason</span>
					<textarea
						bind:value={text}
						maxlength="500"
						rows="2"
						placeholder="โปรดระบุเหตุผล"
						class="w-full rounded-xl bg-[var(--ios-fill)] px-3 py-2.5 text-base text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)]"
					></textarea>
				</label>
			{/if}

			<div aria-live="polite">
				{#if previewError}
					<p role="alert" class="flex items-start gap-2 text-[var(--ios-red)]">
						<Icon name="error" size={18} filled class="mt-px shrink-0" />{previewError}
					</p>
				{:else if previewLoading}
					<p class="flex items-center gap-2 text-[var(--ios-label-secondary)]">
						<span
							class="motion-essential h-4 w-4 animate-spin rounded-full border-2 border-[var(--ios-fill)] border-t-[var(--ios-label-secondary)]"
							aria-hidden="true"
						></span>Calculating…
					</p>
				{:else if preview}
					<div class="space-y-1 rounded-xl bg-[var(--ios-fill)] p-3">
						<div class="flex justify-between text-base font-semibold text-[var(--ios-label)]">
							<span>Refund</span><span class="tabular-nums">{baht(preview.refund_amount)}</span>
						</div>
						{#if preview.manual_refund}
							<p class="text-[var(--ios-label-secondary)]">
								Paid by {preview.refund_method || 'unknown method'} — refund manually; drawer is not touched.
							</p>
						{:else}
							{#each breakdownLines(preview.refund_breakdown) as line (line)}
								<p class="text-[var(--ios-label-secondary)]">Hand back {line}</p>
							{/each}
						{/if}
						{#if preview.points_reversed > 0}
							<p class="text-[var(--ios-label-secondary)]">
								Member points reversed: {preview.points_reversed}
							</p>
						{/if}
					</div>
				{/if}
			</div>

			<div class="grid gap-2">
				<Button variant="destructive" disabled={!canSubmit} onclick={confirm}
					>{busy ? 'Voiding…' : 'Confirm void'}</Button
				>
				{#if blocker}
					<p class="text-center text-xs text-[var(--ios-label-secondary)]">{blocker}</p>
				{/if}
			</div>
		</div>
	{/if}
</BottomSheet>
