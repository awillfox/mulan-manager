<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import LogoUpload from '$lib/components/ios/LogoUpload.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { isOwner } from '$lib/role.svelte';
	import { PARENT } from '$lib/nav';
	import {
		getSettings,
		updateSettings,
		uploadLogo,
		deleteLogo,
		type Settings
	} from '$lib/api/settings';

	let s = $state<Settings | null>(null);
	let loaded = $state(false);
	let saving = $state(false);
	let logoVersion = $state(0);
	// string-bound inputs for numeric fields
	let vat = $state('');
	let ppb = $state('');
	let slideSeconds = $state('');
	let promoEvery = $state('');
	let transitionMs = $state('');
	type Key = 'shop' | 'vat' | 'ppb' | 'slide' | 'promo' | 'transition';
	let errors = $state<Partial<Record<Key, string>>>({});
	// Every key starts null: bind:input can't target undefined (TextField's
	// `input` prop has a fallback → props_invalid_value at runtime).
	let inputs = $state<Record<Key, HTMLInputElement | null>>({
		shop: null,
		vat: null,
		ppb: null,
		slide: null,
		promo: null,
		transition: null
	});
	let snapshot = $state('');

	const owner = $derived(isOwner());
	const form = () =>
		JSON.stringify([
			s?.shop_name,
			s?.receipt_footer,
			vat,
			ppb,
			slideSeconds,
			promoEvery,
			transitionMs
		]);
	const dirty = $derived(!!s && form() !== snapshot);

	async function load() {
		try {
			s = await getSettings();
			vat = String(s.vat_percent);
			ppb = String(s.points_per_baht);
			slideSeconds = String(s.display_slide_seconds);
			promoEvery = String(s.display_promo_every);
			transitionMs = String(s.display_transition_ms);
			snapshot = form();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}
	async function save() {
		if (!s) return;
		const vatN = parseFloat(vat),
			ppbN = parseFloat(ppb);
		const slideSecondsN = parseInt(slideSeconds, 10);
		const promoEveryN = parseInt(promoEvery, 10);
		const transitionMsN = parseInt(transitionMs, 10);
		const e: typeof errors = {};
		if (!s.shop_name.trim()) e.shop = 'Shop name is required';
		if (Number.isNaN(vatN) || vatN < 0 || vatN > 100) e.vat = 'VAT must be 0–100';
		if (Number.isNaN(ppbN) || ppbN < 0) e.ppb = 'Points/baht must be ≥ 0';
		if (Number.isNaN(slideSecondsN) || slideSecondsN <= 0) e.slide = 'Slide duration must be > 0';
		if (Number.isNaN(promoEveryN) || promoEveryN <= 0) e.promo = 'Promo frequency must be > 0';
		if (Number.isNaN(transitionMsN) || transitionMsN < 0) e.transition = 'Transition must be ≥ 0';
		errors = e;
		const first = (['shop', 'vat', 'ppb', 'slide', 'promo', 'transition'] as const).find(
			(k) => e[k]
		);
		if (first) return inputs[first]?.focus();
		saving = true;
		try {
			await updateSettings({
				...s,
				vat_percent: vatN,
				points_per_baht: ppbN,
				display_slide_seconds: slideSecondsN,
				display_promo_every: promoEveryN,
				display_transition_ms: transitionMsN
			});
			snapshot = form();
			showToast('Saved');
		} catch (err) {
			showToast(errorMessage(err), 'error');
		} finally {
			saving = false;
		}
	}
	async function onpick(file: File) {
		try {
			await uploadLogo(file);
			logoVersion++;
			showToast('Logo updated');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	async function onremove() {
		try {
			await deleteLogo();
			logoVersion++;
			showToast('Logo removed');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	$effect(() => {
		load();
	});
</script>

<NavBar title="Settings" back={PARENT['/settings']} />
<OwnerOnlyBanner />

<div class="space-y-6 px-4 pt-1 pb-6">
	{#if !loaded}
		<Skeleton rows={6} />
	{:else if !s}
		<EmptyState icon="error" title="Couldn't load settings" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={load}>Try again</Button>{/snippet}
		</EmptyState>
	{:else}
		<section aria-labelledby="shop-h">
			<h2 id="shop-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Shop
			</h2>
			<Card>
				<div class="space-y-5">
					<LogoUpload version={logoVersion} {onpick} {onremove} disabled={!owner} />
					<TextField
						label="Shop name"
						bind:value={s.shop_name}
						bind:input={inputs.shop}
						placeholder="My Shop"
						error={errors.shop}
						disabled={!owner}
					/>
					<TextField
						label="Receipt footer"
						bind:value={s.receipt_footer}
						placeholder="Thank you!"
						disabled={!owner}
					/>
				</div>
			</Card>
		</section>

		<section aria-labelledby="sales-h">
			<h2 id="sales-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Tax & loyalty
			</h2>
			<Card>
				<div class="space-y-5">
					<TextField
						label="VAT %"
						bind:value={vat}
						bind:input={inputs.vat}
						inputmode="decimal"
						placeholder="7"
						error={errors.vat}
						disabled={!owner}
					/>
					<TextField
						label="Points per ฿"
						bind:value={ppb}
						bind:input={inputs.ppb}
						inputmode="decimal"
						placeholder="1"
						error={errors.ppb}
						disabled={!owner}
					/>
				</div>
			</Card>
		</section>

		<section aria-labelledby="display-h">
			<h2 id="display-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Customer display
			</h2>
			<Card>
				<div class="space-y-5">
					<TextField
						label="Slide duration (seconds)"
						bind:value={slideSeconds}
						bind:input={inputs.slide}
						inputmode="numeric"
						placeholder="8"
						error={errors.slide}
						disabled={!owner}
					/>
					<TextField
						label="Promo every N menu photos"
						bind:value={promoEvery}
						bind:input={inputs.promo}
						inputmode="numeric"
						placeholder="4"
						hint="One promo slot per N menu photos; every promo is shown at least once."
						error={errors.promo}
						disabled={!owner}
					/>
					<TextField
						label="Transition (ms)"
						bind:value={transitionMs}
						bind:input={inputs.transition}
						inputmode="numeric"
						placeholder="600"
						error={errors.transition}
						disabled={!owner}
					/>
				</div>
			</Card>
		</section>
	{/if}
</div>

{#if s && owner}
	<!-- Sticky above the tab bar (compact) / at the bottom edge (expanded). -->
	<div
		class="sticky bottom-[calc(var(--tab-h)+env(safe-area-inset-bottom))] z-20 border-t border-[var(--ios-separator)] bg-[var(--ios-nav-blur)] px-4 py-3 backdrop-blur-xl expanded:bottom-0"
		style="-webkit-backdrop-filter: blur(20px)"
	>
		<div class="flex items-center justify-end gap-3">
			{#if dirty}
				<span class="text-sm text-[var(--ios-label-secondary)]" role="status">Unsaved changes</span>
			{/if}
			<Button onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
		</div>
	</div>
{/if}
