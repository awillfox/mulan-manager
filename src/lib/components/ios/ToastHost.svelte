<script lang="ts">
	import { toasts, dismissToast } from './toast.svelte';
	import Icon from './Icon.svelte';
	import { enterSmall, pop } from '$lib/motion';
	import { animate } from 'animejs';
	import { flip } from 'svelte/animate';
	import { prefersReducedMotion } from 'svelte/motion';
	import { curves } from '$lib/motion/tokens';

	// Enter: spring from the top (anime). Exit: short fade-up. Sibling reflow: FLIP.
	function enter(node: HTMLElement, kind: 'info' | 'error') {
		enterSmall(node);
		if (kind === 'info') {
			const icon = node.querySelector<HTMLElement>('[data-toast-icon]');
			if (icon) pop(icon);
		}
	}

	function leave(node: HTMLElement) {
		const duration = prefersReducedMotion.current
			? curves.fadeReduced.duration
			: curves.exitSmall.duration;
		animate(node, {
			opacity: 0,
			translateY: prefersReducedMotion.current ? 0 : -8,
			duration,
			ease: curves.exitSmall.ease
		});
		return { duration };
	}
</script>

<!-- polite region for info; errors use role=alert on the item itself -->
<div
	class="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4"
	aria-live="polite"
	aria-relevant="additions"
>
	{#each toasts as t (t.id)}
		<button
			type="button"
			role={t.kind === 'error' ? 'alert' : 'status'}
			onclick={() => dismissToast(t.id)}
			use:enter={t.kind}
			out:leave
			animate:flip={{ duration: prefersReducedMotion.current ? 0 : 250 }}
			class="pointer-events-auto flex max-w-[min(92vw,420px)] items-center gap-2 rounded-2xl px-4 py-2.5 text-left text-sm font-medium shadow-[0_8px_24px_rgb(0_0_0/0.18)] {t.kind ===
			'error'
				? 'bg-[var(--ios-red-soft)] text-[var(--ios-red)]'
				: 'bg-[var(--ios-card)] text-[var(--ios-label)]'}"
		>
			<span data-toast-icon class="inline-flex">
				<Icon
					name={t.kind === 'error' ? 'error' : 'check_circle'}
					size={20}
					filled
					class={t.kind === 'error' ? '' : 'text-[var(--ios-success-text)]'}
				/>
			</span>
			<span>{t.message}</span>
			<span class="sr-only">(tap to dismiss)</span>
		</button>
	{/each}
</div>
