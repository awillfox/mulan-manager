// Owner vs staff (spec §12 Q2). The backend is the enforcement point; this
// only pre-disables controls staff would get a 403 for. Gate ONLY what
// ../mulan/main.go puts under RequireRole(owner) or RequireManagerOrPIN.
import { page } from '$app/state';

/**
 * Reactive when read in a template, $derived or $effect.
 * Fails open: only the explicit 'staff' role (managerauth domain.RoleStaff)
 * disables controls, so an unexpected/missing role never locks the owner
 * out of the UI — the backend still answers 403 if it disagrees.
 */
export function isOwner(): boolean {
	return page.data.user?.role !== 'staff';
}
