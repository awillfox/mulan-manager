// Transient feedback for server/network results. Field validation is inline
// (spec §12 Q5); toasts carry what happened after a request.
// Errors stay longer (6 s) than info (2.5 s) and any toast can be tapped away.
type Toast = { id: number; message: string; kind: 'info' | 'error' };
let nextId = 0;
export const toasts = $state<Toast[]>([]);

export function dismissToast(id: number) {
	const i = toasts.findIndex((t) => t.id === id);
	if (i >= 0) toasts.splice(i, 1);
}

export function showToast(message: string, kind: 'info' | 'error' = 'info') {
	const id = nextId++;
	toasts.push({ id, message, kind });
	setTimeout(() => dismissToast(id), kind === 'error' ? 6000 : 2500);
}

/** Maps a backend 403 to the copy staff see everywhere else. */
export function errorMessage(e: unknown): string {
	const m = (e as Error)?.message ?? String(e);
	return m.includes('403') || /forbidden/i.test(m) ? 'Owner only' : m;
}
