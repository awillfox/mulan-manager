import { defineConfig, devices } from '@playwright/test';

// E2E_BASE_URL points the suite at an already-running dev server (e.g. one
// started against a local fixture backend); otherwise `npm run dev` is used.
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:5173';

export default defineConfig({
	// Only e2e specs live in e2e/. Vitest `*.spec.ts` files under src/ are NOT
	// Playwright tests — scoping testDir here keeps Playwright from trying to run them.
	testDir: 'e2e',
	webServer: process.env.E2E_BASE_URL
		? undefined
		: { command: 'npm run dev', port: 5173, reuseExistingServer: true },
	use: { baseURL },
	// The nav differs by window class: bottom tab bar below 840px, side bar at
	// and above it. Phone-flow specs run compact; *.expanded.spec.ts run wide.
	projects: [
		{
			name: 'compact',
			testIgnore: /\.expanded\.spec\.ts$/,
			use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } }
		},
		{
			name: 'expanded',
			testMatch: /\.expanded\.spec\.ts$/,
			use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }
		}
	]
});
