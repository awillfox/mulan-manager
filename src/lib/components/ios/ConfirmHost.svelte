<script lang="ts">
	// Renders ask() prompts as an action sheet (spec §2.3): destructive action
	// on top, Cancel below; Cancel is never the default. Mounted once per layout.
	import { tick, untrack } from 'svelte';
	import { confirmState, settle } from './confirm.svelte';
	import { pushOverlay, popOverlay, isTopOverlay, trapTab } from './overlay.svelte';
	import { panelIn, panelOut } from '$lib/motion';

	let panel = $state<HTMLElement | null>(null);
	let scrim = $state<HTMLElement | null>(null);
	let shown = $state<typeof confirmState.current>(null);
	let overlay: symbol | null = null;
	let returnFocus: HTMLElement | null = null;
	let cancelBtn = $state<HTMLButtonElement | null>(null);

	$effect(() => {
		const next = confirmState.current;
		untrack(async () => {
			if (next) {
				if (!shown) {
					returnFocus = document.activeElement as HTMLElement | null;
					overlay = pushOverlay();
				}
				shown = next;
				await tick();
				if (panel) panelIn(panel, scrim, 'y');
				cancelBtn?.focus({ preventScroll: true });
			} else if (shown && panel) {
				panelOut(panel, scrim, 'y', () => {
					if (confirmState.current) return;
					shown = null;
					if (overlay) popOverlay(overlay);
					overlay = null;
					returnFocus?.focus?.({ preventScroll: true });
				});
			}
		});
	});

	function onkeydown(e: KeyboardEvent) {
		// Ignore the keypress that opened this prompt: microtasks run between
		// window listeners, so by now we may already be the top overlay.
		if (e.defaultPrevented || !shown || !isTopOverlay(overlay)) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			settle(false);
		} else if (panel) trapTab(e, panel);
	}
</script>

<svelte:window {onkeydown} />

{#if shown}
	<div class="fixed inset-0 z-[60]">
		<button
			bind:this={scrim}
			type="button"
			tabindex="-1"
			aria-label="Cancel"
			class="absolute inset-0 bg-[var(--ios-scrim)]"
			style="opacity: 0"
			onclick={() => settle(false)}
		></button>
		<div
			bind:this={panel}
			role="alertdialog"
			aria-modal="true"
			aria-labelledby="confirm-title"
			aria-describedby={shown.message ? 'confirm-msg' : undefined}
			class="absolute inset-x-0 bottom-0 mx-auto w-full max-w-[480px] space-y-2 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
			style="transform: translateY(100%)"
		>
			<div class="overflow-hidden rounded-2xl bg-[var(--ios-card)]">
				<div class="px-4 py-3 text-center">
					<p id="confirm-title" class="text-sm font-semibold text-[var(--ios-label)]">
						{shown.title}
					</p>
					{#if shown.message}
						<p id="confirm-msg" class="mt-1 text-sm text-[var(--ios-label-secondary)]">
							{shown.message}
						</p>
					{/if}
				</div>
				<button
					type="button"
					class="min-h-12 w-full border-t border-[var(--ios-separator)] text-[1.0625rem] font-semibold active:bg-[var(--ios-fill)] {shown.destructive
						? 'text-[var(--ios-red)]'
						: 'text-[var(--ios-blue)]'}"
					onclick={() => settle(true)}>{shown.confirmLabel}</button
				>
			</div>
			<button
				bind:this={cancelBtn}
				type="button"
				class="min-h-12 w-full rounded-2xl bg-[var(--ios-card)] text-[1.0625rem] font-semibold text-[var(--ios-blue)] active:bg-[var(--ios-fill)]"
				onclick={() => settle(false)}>{shown.cancelLabel}</button
			>
		</div>
	</div>
{/if}
