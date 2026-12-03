// One stack for every modal overlay (sheets, pickers, confirm prompts), so
// only the topmost one handles Escape and owns focus, and page scroll is
// locked while any is open. Without it a Picker open above the item editor
// would close both on a single Escape.
const stack = $state<symbol[]>([]);

export function pushOverlay(): symbol {
	const id = Symbol('overlay');
	stack.push(id);
	syncScrollLock();
	return id;
}

export function popOverlay(id: symbol) {
	const i = stack.indexOf(id);
	if (i >= 0) stack.splice(i, 1);
	syncScrollLock();
}

export function isTopOverlay(id: symbol | null): boolean {
	return id !== null && stack[stack.length - 1] === id;
}

function syncScrollLock() {
	if (typeof document === 'undefined') return;
	document.documentElement.style.overflow = stack.length ? 'hidden' : '';
}

const FOCUSABLE =
	'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Keep Tab / Shift+Tab inside `root`. Call from the overlay's keydown. */
export function trapTab(e: KeyboardEvent, root: HTMLElement) {
	if (e.key !== 'Tab') return;
	const items = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
		(el) => el.offsetParent !== null
	);
	if (!items.length) return;
	const first = items[0];
	const last = items[items.length - 1];
	if (e.shiftKey && document.activeElement === first) {
		e.preventDefault();
		last.focus();
	} else if (!e.shiftKey && document.activeElement === last) {
		e.preventDefault();
		first.focus();
	}
}
