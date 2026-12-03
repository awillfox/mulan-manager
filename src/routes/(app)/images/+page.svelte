<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import Badge from '$lib/components/ios/Badge.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { PARENT } from '$lib/nav';
	import {
		listPlaylist,
		listPromos,
		uploadImage,
		addPromo,
		deletePromo,
		proxiedImageUrl,
		type Slide,
		type PromoRow
	} from '$lib/api/images';

	let promos = $state<PromoRow[]>([]);
	let menuSlides = $state<Slide[]>([]);
	let loaded = $state(false);
	let promosFailed = $state(false);
	let slidesFailed = $state(false);
	let uploading = $state(false);
	let deletingId = $state<number | null>(null);
	let fileInput = $state<HTMLInputElement | null>(null);

	const owner = $derived(isOwner());

	async function refresh() {
		// GET /api/display/promos is the management view: every live promo,
		// with its id — the source of truth for this list and for what
		// deletePromo() can target. GET /api/display/playlist is the kiosk's
		// resolved view (only the subset actually interleaved into one
		// playback, and with no ids at all); it's used here only for the
		// read-only "which menu items have a photo" list, since that's the
		// one place that information surfaces.
		// Loaded independently: promos is owner-only, and a staff 403 there
		// must not hide the menu-photo list.
		const [p, s] = await Promise.allSettled([
			owner ? listPromos() : Promise.resolve([] as PromoRow[]),
			listPlaylist()
		]);
		if (p.status === 'fulfilled') promos = p.value;
		else showToast(errorMessage(p.reason), 'error');
		if (s.status === 'fulfilled') menuSlides = s.value.filter((x) => x.kind === 'menu');
		else showToast(errorMessage(s.reason), 'error');
		promosFailed = p.status === 'rejected';
		slidesFailed = s.status === 'rejected';
		loaded = true;
	}

	function pick() {
		fileInput?.click();
	}

	async function onFile(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // allow re-selecting the same file
		if (!file) return;
		uploading = true;
		try {
			const img = await uploadImage(file);
			await addPromo(img.id);
			await refresh();
			showToast('Promo added');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			uploading = false;
		}
	}

	async function remove(row: PromoRow) {
		// Unlike a discount or menu item (plain DB rows a delete just
		// removes), this permanently deletes the image itself from storage
		// once nothing else references it — the copy says so plainly rather
		// than reading like ordinary delisting.
		if (
			!(await ask({
				title: 'Delete this photo?',
				message: 'It is permanently removed from storage and cannot be recovered.'
			}))
		)
			return;
		deletingId = row.id;
		try {
			// A 404 here just means the promo is already gone (deleted
			// elsewhere, or this list was stale) — a normal outcome, not an
			// error the owner needs to interpret.
			const result = await deletePromo(row.id);
			await refresh();
			showToast(result.alreadyGone ? 'Already removed' : 'Promo removed');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			deletingId = null;
		}
	}

	$effect(() => {
		refresh();
	});
</script>

<NavBar title="Display Images" back={PARENT['/images']}>
	{#snippet trailing()}
		<IconButton
			icon="add_photo_alternate"
			label={uploading ? 'Uploading…' : 'Add promo'}
			onclick={pick}
			disabled={uploading || !owner}
		/>
	{/snippet}
</NavBar>
<OwnerOnlyBanner />

<div class="space-y-6 px-4 pt-1 pb-6">
	{#if !loaded}
		<Skeleton variant="cards" rows={2} />
	{:else}
		<section aria-labelledby="promos-h">
			<h2 id="promos-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Promos
			</h2>
			{#if !owner}
				<Card>
					<p class="flex items-center gap-2 text-sm text-[var(--ios-label-secondary)]">
						<Icon name="lock" size={18} filled />Only the owner can view and manage promos.
					</p>
				</Card>
			{:else if promosFailed}
				<EmptyState icon="error" title="Couldn't load promos" subtitle="Try again later.">
					{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
				</EmptyState>
			{:else if promos.length === 0}
				<EmptyState
					icon="photo_library"
					title="No promos yet"
					subtitle="Add an image to rotate into the display."
				>
					{#snippet action()}
						<Button onclick={pick} disabled={uploading}>Add promo</Button>
					{/snippet}
				</EmptyState>
			{:else}
				<ul class="grid grid-cols-2 gap-3 medium:grid-cols-3 expanded:grid-cols-4" use:staggerIn>
					{#each promos as row, i (row.id)}
						<li class="overflow-hidden rounded-2xl bg-[var(--ios-card)]">
							<div class="aspect-square bg-[var(--ios-fill)]">
								<img
									src={proxiedImageUrl(row.url)}
									alt="Promo {i + 1}"
									class="h-full w-full object-cover"
								/>
							</div>
							<div class="flex items-center justify-between gap-2 py-1 pr-1 pl-3">
								<Badge tone="info">Promo</Badge>
								<IconButton
									icon="delete"
									tone="destructive"
									label={deletingId === row.id ? 'Removing…' : `Remove promo ${i + 1}`}
									disabled={deletingId === row.id}
									onclick={() => remove(row)}
								/>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section aria-labelledby="photos-h">
			<h2 id="photos-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				Menu Photos
			</h2>
			{#if slidesFailed}
				<EmptyState icon="error" title="Couldn't load menu photos" subtitle="Try again later.">
					{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
				</EmptyState>
			{:else if menuSlides.length === 0}
				<EmptyState
					icon="photo_camera"
					title="No menu photos yet"
					subtitle="Attach photos to menu items under Menu — a photo-less item never appears on the display."
				/>
			{:else}
				<Card padded={false}>
					{#each menuSlides as slide, i (`${slide.name ?? ''}-${i}`)}
						<ListRow divider={i < menuSlides.length - 1}>
							<div class="flex items-center gap-3">
								<div
									class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[var(--ios-fill)] text-[var(--ios-label-secondary)]"
								>
									{#if slide.url}
										<img
											src={proxiedImageUrl(slide.url)}
											alt=""
											class="h-full w-full object-cover"
										/>
									{:else}
										<Icon name="photo_camera" size={20} />
									{/if}
								</div>
								<div class="min-w-0">
									<p class="truncate font-medium text-[var(--ios-label)]">{slide.name}</p>
									{#if slide.price != null}
										<p class="text-sm text-[var(--ios-label-secondary)] tabular-nums">
											฿{slide.price.toFixed(2)}
										</p>
									{/if}
								</div>
							</div>
							{#snippet trailing()}
								{#if !slide.url}<Badge>No photo</Badge>{/if}
							{/snippet}
						</ListRow>
					{/each}
				</Card>
			{/if}
		</section>
	{/if}

	<input
		bind:this={fileInput}
		type="file"
		accept="image/png,image/jpeg"
		class="hidden"
		onchange={onFile}
	/>
</div>
