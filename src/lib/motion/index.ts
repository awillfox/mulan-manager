// Motion helpers (spec §6). Every helper:
//  - runs only in the browser (actions/effects/handlers — never during SSR),
//  - checks prefers-reduced-motion and degrades to a short fade or nothing,
//  - never blocks input, and is interruptible: anime's default
//    `composition: 'replace'` makes a new animate() on the same property
//    retarget from the current value.
import { animate, stagger, utils, type JSAnimation, type AnimationParams } from 'animejs';
import { prefersReducedMotion } from 'svelte/motion';
import type { Action } from 'svelte/action';
import { springs, curves } from './tokens';

export { springs, curves };

export const reduced = () => prefersReducedMotion.current;

type Done = () => void;

const prop = (axis: 'x' | 'y') => (axis === 'y' ? 'translateY' : 'translateX');

/**
 * Slide a panel in from an edge. `axis` y = bottom sheet, x = trailing side panel.
 * Reduced motion: fade only.
 */
export function panelIn(panel: HTMLElement, scrim: HTMLElement | null, axis: 'x' | 'y') {
	if (reduced()) {
		utils.set(panel, { translateX: 0, translateY: 0 });
		animate([panel, scrim].filter(Boolean) as HTMLElement[], {
			opacity: [0, 1],
			...curves.fadeReduced
		});
		return;
	}
	utils.set(panel, { opacity: 1 });
	const params: AnimationParams = { ease: springs.defaultSpatial() };
	params[prop(axis)] = ['100%', '0%'];
	animate(panel, params);
	if (scrim) animate(scrim, { opacity: [0, 1], ease: springs.defaultEffects() });
}

/** Slide a panel out; `done` fires when it has left (caller unmounts). */
export function panelOut(
	panel: HTMLElement,
	scrim: HTMLElement | null,
	axis: 'x' | 'y',
	done: Done
) {
	if (reduced()) {
		animate([panel, scrim].filter(Boolean) as HTMLElement[], {
			opacity: 0,
			...curves.fadeReduced,
			onComplete: done
		});
		return;
	}
	const params: AnimationParams = { ...curves.exit, onComplete: done };
	params[prop(axis)] = '100%';
	animate(panel, params);
	if (scrim) animate(scrim, { opacity: 0, ...curves.exitSmall });
}

/** Snap a dragged panel back to rest. */
export function panelSnapBack(panel: HTMLElement, axis: 'x' | 'y') {
	const params: AnimationParams = reduced() ? { duration: 0 } : { ease: springs.fastSpatial() };
	params[prop(axis)] = '0%';
	animate(panel, params);
}

/**
 * use:pressable — spring scale .97 while pressed (reduced: opacity .7).
 * Pointer-only; keyboard activation needs no motion.
 */
export const pressable: Action<HTMLElement> = (node) => {
	const down = () => {
		if (node.matches(':disabled')) return;
		if (reduced()) animate(node, { opacity: 0.7, duration: 0 });
		else animate(node, { scale: 0.97, ease: springs.fastSpatial() });
	};
	const up = () => {
		if (reduced()) animate(node, { opacity: 1, duration: 0 });
		else animate(node, { scale: 1, ease: springs.fastSpatial() });
	};
	node.addEventListener('pointerdown', down);
	for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) node.addEventListener(ev, up);
	return {
		destroy() {
			node.removeEventListener('pointerdown', down);
			for (const ev of ['pointerup', 'pointerleave', 'pointercancel'])
				node.removeEventListener(ev, up);
			utils.remove(node);
		}
	};
};

/**
 * use:staggerIn — on mount, fade + rise the element's direct children
 * (first 8 only; the rest appear immediately). Run once per mount, so a
 * refetch that keeps the list mounted does not replay it.
 */
export const staggerIn: Action<HTMLElement, { max?: number } | undefined> = (node, opts) => {
	if (reduced()) return;
	const kids = Array.from(node.children).slice(0, opts?.max ?? 8) as HTMLElement[];
	if (!kids.length) return;
	const anim: JSAnimation = animate(kids, {
		opacity: [0, 1],
		translateY: [8, 0],
		ease: springs.defaultEffects(),
		delay: stagger(30)
	});
	return {
		destroy() {
			anim.revert();
		}
	};
};

/**
 * Tween a number shown as text. Returns a cancel function.
 * Reduced motion: writes the final value immediately.
 */
export function countTo(
	el: HTMLElement,
	from: number,
	to: number,
	format: (n: number) => string
): () => void {
	if (reduced() || from === to) {
		el.textContent = format(to);
		return () => {};
	}
	const state = { v: from };
	const anim = animate(state, {
		v: to,
		ease: springs.slowEffects(),
		onUpdate: () => (el.textContent = format(state.v)),
		onComplete: () => (el.textContent = format(to))
	});
	return () => {
		anim.pause();
		el.textContent = format(to);
	};
}

/** Height-auto expand/collapse for disclosure content. */
export function expand(el: HTMLElement) {
	if (reduced()) return;
	const h = el.scrollHeight;
	animate(el, {
		height: [0, h],
		opacity: [0, 1],
		ease: springs.defaultSpatial(),
		onComplete: () => utils.set(el, { height: 'auto' })
	});
}

/** Fade + rise a freshly inserted element (toast, editor row). */
export function enterSmall(el: HTMLElement, fromY = -16) {
	if (reduced()) {
		animate(el, { opacity: [0, 1], ...curves.fadeReduced });
		return;
	}
	animate(el, { opacity: [0, 1], translateY: [fromY, 0], ease: springs.fastSpatial() });
}

/** Expressive pop (success icon only). */
export function pop(el: HTMLElement) {
	if (reduced()) return;
	animate(el, { scale: [0.6, 1], ...curves.pop });
}

/** Route-change motion for `main` (spec §6.1). */
export type NavKind = 'top' | 'forward' | 'back' | 'lateral-left' | 'lateral-right';

export function navOut(main: HTMLElement): Promise<void> {
	return new Promise((resolve) => {
		if (reduced()) return resolve();
		animate(main, { opacity: 0, ...curves.fadeOut, onComplete: () => resolve() });
	});
}

export function navIn(main: HTMLElement, kind: NavKind) {
	if (reduced()) {
		animate(main, { opacity: [0, 1], translateX: 0, ...curves.fadeReduced });
		return;
	}
	if (kind === 'top') {
		animate(main, { opacity: [0, 1], translateX: 0, ...curves.fadeIn });
		return;
	}
	const dx = kind === 'forward' || kind === 'lateral-right' ? 32 : -32;
	animate(main, { opacity: [0, 1], translateX: [dx, 0], ...curves.enterPage });
}
