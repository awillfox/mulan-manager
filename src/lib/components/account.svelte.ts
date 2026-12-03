// Change-password sheet is reachable from More › Account and the side bar
// footer, so its open state lives here and the sheet is mounted once.
export const account = $state({ pwOpen: false });

export function openChangePassword() {
	account.pwOpen = true;
}
