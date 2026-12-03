<script lang="ts">
	import type { Snippet } from 'svelte';
	import { tick, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { utils } from 'animejs';
	import { panelIn, panelOut, panelSnapBack } from '$lib/motion';
	import { pushOverlay, popOverlay, isTopOverlay, trapTab } from './overlay.svelte';
	import { ask } from './confirm.svelte';

	let {
		open = $bindable(false),
		title,
		dirty = false,
		closeLabel = 'Cancel',
		trailing,
		children
	}: {
		open?: boolean;
		title?: string;
		/** When true, user-initiated dismissal asks "Discard changes?" first. */
		dirty?: boolean;
		closeLabel?: string;
		/** Header trailing action, e.g. the Save button. */
		trailing?: Snippet;
		children: Snippet;
	} = $props();

	// Side panel from the trailing edge at expanded width (spec §4); bottom sheet below.
	const wide = new MediaQuery('min-width: 840px', false);
	const axis = $derived<'x' | 'y'>(wide.current ? 'x' : 'y');

	let rendered = $state(false);
	let panel = $state<HTMLElement | null>(null);
	let scrim = $state<HTMLElement | null>(null);
	let overlay: symbol | null = null;
	let returnFocus: HTMLElement | null = null;
	const titleId = `sheet-${Math.random().toString(36).slice(2, 8)}`;

	$effect(() => {
		const isOpen = open;
		untrack(() => (isOpen ? show() : hide()));
	});

	async function show() {
		if (!rendered) {
			returnFocus = document.activeElement as HTMLElement | null;
			rendered = true;
			overlay = pushOverlay();
			await tick();
		}
		if (!panel) return;
		panelIn(panel, scrim, axis);
		// Focus the dialog itself, not its first field: on a phone, focusing an
		// input pops the keyboard just to view a record. Tab moves into the form.
		panel.focus({ preventScroll: true });
	}

	function hide() {
		if (!rendered || !panel) return;
		panelOut(panel, scrim, axis, () => {
			if (open) return; // re-opened mid-close: show() already retargeted
			rendered = false;
			if (overlay) popOverlay(overlay);
			overlay = null;
			returnFocus?.focus?.({ preventScroll: true });
		});
	}

	/** Every user-initiated dismissal goes through here (never a post-save close). */
	export async function requestClose() {
		if (dirty) {
			const discard = await ask({
				title: 'Discard changes?',
				confirmLabel: 'Discard',
				cancelLabel: 'Keep editing',
				destructive: true
			});
			if (!discard) {
				if (panel) panelSnapBack(panel, axis);
				return;
			}
		}
		open = false;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.defaultPrevented || !rendered || !isTopOverlay(overlay)) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			requestClose();
		} else if (panel) trapTab(e, panel);
	}

	// Drag the handle down to dismiss (compact/medium only).
	let dragY = 0;
	let startY = 0;
	let lastY = 0;
	let lastT = 0;
	let velocity = 0;
	let dragging = false;

	function dragStart(e: PointerEvent) {
		if (!panel) return;
		dragging = true;
		startY = lastY = e.clientY;
		lastT = performance.now();
		velocity = 0;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function dragMove(e: PointerEvent) {
		if (!dragging || !panel) return;
		dragY = Math.max(0, e.clientY - startY);
		const now = performance.now();
		velocity = (e.clientY - lastY) / Math.max(1, now - lastT);
		lastY = e.clientY;
		lastT = now;
		utils.set(panel, { translateY: dragY }); // follows the finger 1:1
	}
	function dragEnd() {
		if (!dragging || !panel) return;
		dragging = false;
		const dismiss = dragY > panel.offsetHeight * 0.3 || velocity > 0.5;
		dragY = 0;
		if (dismiss) requestClose();
		else panelSnapBack(panel, axis);
	}
</script>

<svelte:window {onkeydown} />

{#if rendered}
	<div class="fixed inset-0 z-40">
		<button
			bind:this={scrim}
			type="button"
			aria-label="Close"
			tabindex="-1"
			class="absolute inset-0 bg-[var(--ios-scrim)]"
			style="opacity: 0"
			onclick={requestClose}
		></button>
		<div
			bind:this={panel}
			role="dialog"
			aria-modal="true"
			aria-labelledby={title ? titleId : undefined}
			aria-label={title ? undefined : 'Sheet'}
			tabindex="-1"
			class="absolute flex flex-col overflow-hidden bg-[var(--ios-grouped-bg)] shadow-[0_-8px_24px_rgb(0_0_0/0.12)] outline-none {wide.current
				? 'inset-y-0 right-0 w-[440px] max-w-full rounded-l-[20px]'
				: 'inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-[600px] rounded-t-[20px]'}"
			style="transform: {wide.current ? 'translateX(100%)' : 'translateY(100%)'}"
		>
			{#if !wide.current}
				<div
					class="flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-1"
					onpointerdown={dragStart}
					onpointermove={dragMove}
					onpointerup={dragEnd}
					onpointercancel={dragEnd}
					aria-hidden="true"
				>
					<div class="h-1.5 w-9 rounded-full bg-[var(--ios-label-tertiary)]"></div>
				</div>
			{/if}
			<header
				class="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 {wide.current
					? 'pt-4 pb-2'
					: 'pb-2'}"
			>
				<button
					type="button"
					class="min-h-11 justify-self-start rounded-lg px-2 text-[var(--ios-blue)]"
					onclick={requestClose}>{closeLabel}</button
				>
				{#if title}
					<h2
						id={titleId}
						class="max-w-[60vw] truncate text-[1.0625rem] font-semibold text-[var(--ios-label)]"
					>
						{title}
					</h2>
				{:else}
					<span></span>
				{/if}
				<div class="justify-self-end">{@render trailing?.()}</div>
			</header>
			<div
				class="min-h-0 flex-1 overflow-y-auto px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
			>
				{@render children()}
			</div>
		</div>
	</div>
{/if}
