// In-app replacement for window.confirm(): `if (!(await ask({...}))) return;`
// Rendered by <ConfirmHost/> (mounted once in the app layout). Copy is passed
// through verbatim so existing confirm texts survive the redesign unchanged.
export type AskOptions = {
	title: string;
	message?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	destructive?: boolean;
};

type Pending = AskOptions & { resolve: (ok: boolean) => void };

export const confirmState = $state<{ current: Pending | null }>({ current: null });

export function ask(opts: AskOptions): Promise<boolean> {
	// A second ask while one is open resolves the first as cancelled.
	confirmState.current?.resolve(false);
	return new Promise((resolve) => {
		confirmState.current = {
			confirmLabel: 'Delete',
			cancelLabel: 'Cancel',
			destructive: true,
			...opts,
			resolve
		};
	});
}

export function settle(ok: boolean) {
	const p = confirmState.current;
	confirmState.current = null;
	p?.resolve(ok);
}
