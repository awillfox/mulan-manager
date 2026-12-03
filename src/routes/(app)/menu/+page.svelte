<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import SegmentedLinks from '$lib/components/ios/SegmentedLinks.svelte';
	import OwnerOnlyBanner from '$lib/components/ios/OwnerOnlyBanner.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import ListRow from '$lib/components/ios/ListRow.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import SelectField from '$lib/components/ios/SelectField.svelte';
	import Toggle from '$lib/components/ios/Toggle.svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Picker from '$lib/components/ios/Picker.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import CategoriesSheet from '$lib/components/CategoriesSheet.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { staggerIn, pressable } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { CATALOG } from '$lib/nav';
	import { listCategories, type Category } from '$lib/api/categories';
	import { listOptionGroups, type OptionGroup } from '$lib/api/optionGroups';
	import {
		listMenus,
		createMenu,
		updateMenu,
		toggleMenu,
		deleteMenu,
		setMenuBaseOptions,
		setMenuGroups,
		setMenuImage,
		type Menu
	} from '$lib/api/menus';
	import { serializeMenuGroups, type GroupEntry, type OptionRow } from '$lib/api/menuGroups';
	import { uploadImage, proxiedImageUrl, listPlaylist, type Slide } from '$lib/api/images';

	let menus = $state<Menu[]>([]);
	let cats = $state<Category[]>([]);
	let presets = $state<OptionGroup[]>([]);
	// Read-only lookup for photo previews (see fImageId/fPhotoPreview below)
	// — the "menu" kind slides from GET /api/display/playlist, same source
	// the Images page uses for its own "which items have a photo" list.
	let menuSlides = $state<Slide[]>([]);
	let loaded = $state(false); // skeleton only before the first load; refetches keep rows
	let errored = $state(false);
	let catSheet = $state(false);
	let pickerOpen = $state(false);
	let toggling = $state<number | null>(null);

	const owner = $derived(isOwner());

	// editor state
	let sheetOpen = $state(false);
	let editingId = $state<number | null>(null);
	let fName = $state('');
	let fVfd = $state('');
	let fPrice = $state('');
	let fCat = $state<number | null>(null);
	let fActive = $state(true);
	let fFav = $state(false);
	let baseRows = $state<{ name: string; price: string }[]>([]);
	let groupEntries = $state<GroupEntry[]>([]);
	let saving = $state(false);
	let nameError = $state('');
	let nameInput = $state<HTMLInputElement | null>(null);
	let snapshot = '';
	const form = () =>
		JSON.stringify([fName, fVfd, fPrice, fCat, fActive, fFav, baseRows, groupEntries]);
	const dirty = $derived(sheetOpen && owner && form() !== snapshot);

	// Display photo (customer-facing menu slide). `fImageId` is the
	// authoritative "has a photo" fact, straight off the menu row.
	// `fPhotoPreview` is populated two ways: right after this editor
	// uploads one (see onPhotoChange), or by matching this item's name
	// against the playlist (see findPhotoPreview) when opening an item
	// that already has a photo from an earlier session — GET /api/menus
	// returns image_id but not the image's object_key, and the backend has
	// no endpoint to look up an image by id, so this is a client-side
	// workaround rather than a real id-based lookup.
	let fImageId = $state<number | null>(null);
	let fPhotoPreview = $state<{ url: string } | null>(null);
	let photoInput = $state<HTMLInputElement | null>(null);
	let photoBusy = $state(false);

	const baht = (n: number) => '฿' + n.toFixed(2);
	// When a menu has base options the list price is ignored — show up to the
	// first 4 base prices (configured order), "…" if more, else the plain price.
	const priceLabel = (m: Menu) => {
		if (!m.base_options.length) return baht(m.price);
		const shown = m.base_options.slice(0, 4).map((b) => baht(b.price));
		return shown.join(' / ') + (m.base_options.length > 4 ? ' …' : '');
	};
	const catName = (id: number | null) => cats.find((c) => c.id === id)?.name ?? 'Uncategorized';
	const hasBase = $derived(baseRows.some((r) => r.name.trim()));
	const catOptions = $derived([
		{ label: 'Uncategorized', value: null as number | null },
		...cats.map((c) => ({ label: c.name, value: c.id as number | null }))
	]);

	// Items grouped by category, in the order the backend returns them.
	const sections = $derived.by(() => {
		const out: { cid: number | null; name: string; items: Menu[] }[] = [];
		for (const m of menus) {
			let s = out.find((x) => x.cid === m.category_id);
			if (!s) {
				s = { cid: m.category_id, name: catName(m.category_id), items: [] };
				out.push(s);
			}
			s.items.push(m);
		}
		return out;
	});

	async function refresh() {
		try {
			[menus, cats, presets, menuSlides] = await Promise.all([
				listMenus(),
				listCategories(),
				listOptionGroups(),
				// Isolated with its own .catch: the playlist only feeds photo
				// *previews* (see findPhotoPreview), so a failure here should
				// degrade to the existing "preview unavailable" glyph, not
				// throw and blank the whole menu editor via the outer catch.
				listPlaylist()
					.then((slides) => slides.filter((s) => s.kind === 'menu'))
					.catch(() => [])
			]);
			errored = false;
		} catch (e) {
			if (!loaded) errored = true;
			showToast(errorMessage(e), 'error');
		} finally {
			loaded = true;
		}
	}

	// Matches this item's name against the playlist's "menu" kind entries to
	// find a thumbnail — the same technique the Images page uses for its
	// read-only "which items have a photo" list. This is a NAME match, not
	// an id match, because GET /api/menus has no object_key and there is no
	// image-by-id endpoint (see the comment above fImageId): fixing that
	// properly means joining menus -> images and threading object_key
	// through toMenuResponse on GET /api/menus, which is on the live POS's
	// hot path — not worth the risk for an admin-UI convenience. The
	// consequence: two menu items sharing a name can show each other's
	// thumbnail here. An inactive item, or one dropped from the playlist for
	// any other server-side reason, simply won't match and falls back to the
	// "preview unavailable" glyph — same as before this fix.
	function findPhotoPreview(name: string): { url: string } | null {
		// The playlist now carries EVERY active menu item, including those
		// with no photo (url ''), so a name match alone would claim a
		// thumbnail for every item and render a broken <img>. Require a url
		// too — that is what "has a photo" means now.
		const match = menuSlides.find((s) => s.name === name && s.url !== '');
		return match ? { url: proxiedImageUrl(match.url) } : null;
	}

	function open(m: Menu | null) {
		editingId = m?.id ?? null;
		fName = m?.name ?? '';
		fVfd = m?.vfd_name ?? '';
		fPrice = m ? String(m.price ?? '') : '';
		fCat = m?.category_id ?? null;
		fActive = m?.active ?? true;
		fFav = m?.favourite ?? false;
		fImageId = m?.image_id ?? null;
		fPhotoPreview = fImageId != null && m ? findPhotoPreview(m.name) : null;
		baseRows = m ? m.base_options.map((b) => ({ name: b.name, price: String(b.price) })) : [];
		groupEntries = m
			? m.option_groups.map((g): GroupEntry => {
					const options: OptionRow[] = g.options.map((o) => ({
						name: o.name,
						delta: String(o.price_delta)
					}));
					return g.isolated
						? { kind: 'isolated', name: g.name, selection_mode: g.selection_mode, options }
						: {
								kind: 'shared',
								sourceId: g.id,
								name: g.name,
								selection_mode: g.selection_mode,
								options
							};
				})
			: [];
		nameError = '';
		snapshot = form(); // the form is filled synchronously above, so this is the clean state
		sheetOpen = true;
	}

	async function toggle(m: Menu) {
		toggling = m.id;
		try {
			await toggleMenu(m.id);
			await refresh();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			toggling = null;
		}
	}

	// Photo attach/remove. Unlike base options and option groups, this is a
	// live call the moment a file is picked — not something batched into
	// save() — because it needs a real menu id (upload → PUT .../image), and
	// an unsaved new item has none yet. So the control stays disabled until
	// the item has been saved once (editingId != null); see the template.
	function choosePhoto() {
		photoInput?.click();
	}
	async function onPhotoChange(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = ''; // allow re-selecting the same file
		if (!file || editingId == null) return;
		photoBusy = true;
		try {
			const img = await uploadImage(file);
			await setMenuImage(editingId, img.id);
			fImageId = img.id;
			fPhotoPreview = { url: proxiedImageUrl(img.url) };
			await refresh();
			showToast('Photo attached');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			photoBusy = false;
		}
	}
	async function removePhoto() {
		if (editingId == null || fImageId == null) return;
		photoBusy = true;
		try {
			await setMenuImage(editingId, null);
			fImageId = null;
			fPhotoPreview = null;
			await refresh();
			showToast('Photo removed');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			photoBusy = false;
		}
	}

	// base options
	function addBase() {
		baseRows.push({ name: '', price: '' });
	}
	function removeBase(i: number) {
		baseRows.splice(i, 1);
	}

	// option groups
	function attachShared(presetId: number) {
		const p = presets.find((x) => x.id === presetId);
		if (!p) return;
		groupEntries.push({
			kind: 'shared',
			sourceId: p.id,
			name: p.name,
			selection_mode: p.selection_mode,
			options: p.options.map((o) => ({ name: o.name, delta: String(o.price_delta) }))
		});
	}
	function addOneOff() {
		groupEntries.push({
			kind: 'isolated',
			name: 'New group',
			selection_mode: 'single_required',
			options: [{ name: '', delta: '' }]
		});
	}
	function detach(i: number) {
		groupEntries.splice(i, 1);
	}
	function toggleCustomize(i: number) {
		const e = groupEntries[i];
		if (e.kind === 'shared')
			groupEntries[i] = {
				kind: 'isolated',
				sourceId: e.sourceId,
				name: e.name,
				selection_mode: e.selection_mode,
				options: e.options.map((o) => ({ ...o }))
			};
		else if (e.sourceId != null)
			groupEntries[i] = {
				kind: 'shared',
				sourceId: e.sourceId,
				name: e.name,
				selection_mode: e.selection_mode,
				options: e.options
			};
		// a one-off isolated (no sourceId) cannot revert to shared — leave as-is
	}
	function addOpt(i: number) {
		groupEntries[i].options.push({ name: '', delta: '' });
	}
	function removeOpt(i: number, k: number) {
		groupEntries[i].options.splice(k, 1);
	}

	const attachablePresets = $derived(
		presets.filter((p) => !groupEntries.some((e) => e.kind === 'shared' && e.sourceId === p.id))
	);

	async function save() {
		nameError = fName.trim() ? '' : 'Name is required';
		if (nameError) return nameInput?.focus();
		const price = parseFloat(fPrice) || 0;
		saving = true;
		let touched = false; // something was written: refresh the list even on a later failure
		try {
			let id = editingId;
			const input = {
				name: fName.trim(),
				price,
				category_id: fCat,
				vfd_name: fVfd.trim().slice(0, 20),
				favourite: fFav
			};
			let saved: Menu;
			if (id == null) {
				saved = await createMenu(input);
				id = saved.id;
				// Promote to edit mode immediately: if a later step (base options /
				// option groups) fails, a Save retry must PATCH this menu, not create
				// a duplicate.
				editingId = saved.id;
			} else saved = await updateMenu(id, input);
			touched = true;

			const base = baseRows
				.filter((r) => r.name.trim())
				.map((r) => ({ name: r.name.trim(), price: parseFloat(r.price) || 0 }));
			try {
				await setMenuBaseOptions(id, base);
			} catch (e) {
				throw new Error('Base options: ' + (e as Error).message, { cause: e });
			}
			try {
				await setMenuGroups(id, serializeMenuGroups(groupEntries));
			} catch (e) {
				throw new Error('Option groups: ' + (e as Error).message, { cause: e });
			}
			// The create/update body has no `active` field (backend menuRequest),
			// so the editor's Active switch is applied through /toggle, which
			// flips the flag and notifies the POS. New items start active
			// (menus.active DEFAULT true), so a new item saved as Off toggles once.
			if (saved.active !== fActive) {
				try {
					await toggleMenu(id);
				} catch (e) {
					throw new Error('Active: ' + (e as Error).message, { cause: e });
				}
			}

			sheetOpen = false;
			await refresh();
			showToast('Saved');
		} catch (e) {
			showToast(errorMessage(e), 'error');
			if (touched) await refresh();
		} finally {
			saving = false;
		}
	}
	async function remove() {
		if (editingId == null) return;
		if (!(await ask({ title: 'Delete this item?' }))) return;
		try {
			await deleteMenu(editingId);
			sheetOpen = false;
			await refresh();
			showToast('Deleted');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	$effect(() => {
		refresh();
	});

	const rowInput =
		'h-11 min-w-0 rounded-xl bg-[var(--ios-fill)] px-3 text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)] disabled:opacity-70';
</script>

<NavBar title="Menu">
	{#snippet trailing()}
		<IconButton icon="print" label="Print menu" href="/menu-generator" />
		<IconButton icon="category" label="Categories" onclick={() => (catSheet = true)} />
		<IconButton icon="add" label="Add item" onclick={() => open(null)} disabled={!owner} />
	{/snippet}
</NavBar>
<SegmentedLinks items={CATALOG} label="Menu sections" />
<OwnerOnlyBanner />

<div class="space-y-5 px-4 pt-1 pb-6">
	{#if !loaded}
		<Skeleton rows={6} />
	{:else if errored}
		<EmptyState icon="error" title="Couldn't load the menu" subtitle="Try again later.">
			{#snippet action()}<Button variant="tinted" onclick={refresh}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if menus.length === 0}
		<EmptyState icon="local_cafe" title="No items" subtitle="Add your first menu item.">
			{#snippet action()}
				{#if owner}<Button onclick={() => open(null)}>Add item</Button>{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<div class="space-y-5" use:staggerIn>
			{#each sections as section (section.cid)}
				<section aria-labelledby="cat-{section.cid ?? 'none'}">
					<h2
						id="cat-{section.cid ?? 'none'}"
						class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]"
					>
						{section.name}
					</h2>
					<Card padded={false}>
						{#each section.items as m, i (m.id)}
							<ListRow divider={i < section.items.length - 1} onclick={() => open(m)}>
								<span class="flex items-center gap-1.5 font-medium text-[var(--ios-label)]">
									{#if m.favourite}
										<Icon
											name="star"
											filled
											size={18}
											label="Favourite"
											class="shrink-0 text-[var(--ios-favourite)]"
										/>
									{/if}
									<span class="min-w-0 truncate">{m.name}</span>
									{#if m.image_id != null}
										<Icon
											name="photo_camera"
											size={16}
											label="Has a display photo"
											class="shrink-0 text-[var(--ios-label-secondary)]"
										/>
									{/if}
								</span>
								<span class="mt-0.5 block text-sm text-[var(--ios-label-secondary)] tabular-nums">
									{priceLabel(m)}
								</span>
								{#snippet trailing()}
									<div class="flex items-center gap-2">
										<button
											type="button"
											aria-pressed={m.active}
											aria-label="{m.name} available"
											disabled={!owner || toggling === m.id}
											onclick={(e) => {
												e.stopPropagation();
												toggle(m);
											}}
											use:pressable
											class="flex min-h-11 min-w-12 items-center justify-center disabled:cursor-default"
										>
											<span
												class="rounded-full px-2.5 py-0.5 text-xs font-medium {m.active
													? 'bg-[var(--ios-success-soft)] text-[var(--ios-success-text)]'
													: 'bg-[var(--ios-fill)] text-[var(--ios-on-fill-secondary)]'}"
											>
												{m.active ? 'On' : 'Off'}
											</span>
										</button>
									</div>
								{/snippet}
							</ListRow>
						{/each}
					</Card>
				</section>
			{/each}
		</div>
	{/if}
</div>

<CategoriesSheet bind:open={catSheet} onchanged={refresh} />

<Picker
	bind:open={pickerOpen}
	title="Attach a group"
	options={attachablePresets.map((p) => ({ label: p.name, value: p.id }))}
	onselect={(v) => typeof v === 'number' && attachShared(v)}
/>

<BottomSheet
	bind:open={sheetOpen}
	title={editingId == null ? 'New item' : owner ? 'Edit item' : 'Item'}
	closeLabel={owner ? 'Cancel' : 'Close'}
	{dirty}
>
	{#snippet trailing()}
		{#if owner}
			<Button size="sm" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
		{/if}
	{/snippet}
	<div class="space-y-5 pb-2">
		<TextField
			label="Name"
			bind:value={fName}
			bind:input={nameInput}
			placeholder="e.g. Iced Coffee"
			error={nameError}
			disabled={!owner}
		/>
		<TextField
			label="VFD name (≤20)"
			bind:value={fVfd}
			placeholder="ICED COFFEE"
			maxlength={20}
			disabled={!owner}
		/>
		<TextField
			label="Price (฿)"
			bind:value={fPrice}
			inputmode="decimal"
			placeholder="50.00"
			hint={hasBase ? 'Ignored — base options set the price.' : ''}
			disabled={!owner}
		/>
		<SelectField label="Category" bind:value={fCat} options={catOptions} disabled={!owner} />
		<Card>
			<Toggle label="Active" bind:checked={fActive} disabled={!owner} />
			<div class="my-1 border-t border-[var(--ios-separator)]"></div>
			<Toggle label="Favourite (pinned under All at POS)" bind:checked={fFav} disabled={!owner} />
		</Card>

		<!-- Display photo -->
		<section aria-labelledby="photo-h">
			<h3 id="photo-h" class="mb-1 text-sm text-[var(--ios-label-secondary)]">
				Photo (for the customer display)
			</h3>
			{#if editingId == null}
				<p class="text-sm text-[var(--ios-label-secondary)]">
					Save the item first, then add a photo.
				</p>
			{:else}
				<div class="flex items-center gap-4">
					<div
						class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--ios-fill)] text-[var(--ios-label-secondary)]"
					>
						{#if fPhotoPreview}
							<img src={fPhotoPreview.url} alt={fName} class="h-full w-full object-cover" />
						{:else if fImageId != null}
							<Icon
								name="photo_camera"
								size={28}
								label="Photo attached — preview unavailable until replaced"
							/>
						{:else}
							<span class="text-xs">None</span>
						{/if}
					</div>
					{#if owner}
						<div class="flex flex-wrap gap-2">
							<Button variant="tinted" onclick={choosePhoto} disabled={photoBusy}>
								{fImageId != null ? 'Replace' : 'Upload'}
							</Button>
							{#if fImageId != null}
								<Button variant="plain" onclick={removePhoto} disabled={photoBusy}>Remove</Button>
							{/if}
						</div>
					{/if}
					<input
						bind:this={photoInput}
						type="file"
						accept="image/png,image/jpeg"
						class="hidden"
						onchange={onPhotoChange}
					/>
				</div>
			{/if}
		</section>

		<!-- Base options -->
		<section aria-labelledby="base-h">
			<h3 id="base-h" class="mb-1 text-sm text-[var(--ios-label-secondary)]">
				Base options (name · ฿ absolute price)
			</h3>
			<div class="space-y-2">
				{#each baseRows as row, i (i)}
					<div class="flex items-center gap-2">
						<input
							bind:value={row.name}
							aria-label="Base option {i + 1} name"
							placeholder="e.g. Iced"
							disabled={!owner}
							class="{rowInput} flex-1"
						/>
						<input
							bind:value={row.price}
							aria-label="Base option {i + 1} price"
							inputmode="decimal"
							placeholder="50.00"
							disabled={!owner}
							class="{rowInput} w-24"
						/>
						{#if owner}
							<IconButton
								icon="do_not_disturb_on"
								label="Remove base option {i + 1}"
								tone="destructive"
								onclick={() => removeBase(i)}
							/>
						{/if}
					</div>
				{/each}
			</div>
			{#if owner}
				<div class="mt-1 flex">
					<Button variant="plain" size="sm" onclick={addBase}>
						<Icon name="add" size={20} />Add base option
					</Button>
				</div>
			{/if}
		</section>

		<!-- Option groups -->
		<section aria-labelledby="groups-h">
			<h3 id="groups-h" class="mb-1 text-sm text-[var(--ios-label-secondary)]">Option groups</h3>
			<div class="space-y-3">
				{#each groupEntries as entry, i (i)}
					<Card>
						<div class="flex items-center justify-between gap-2">
							<span class="min-w-0 truncate font-medium text-[var(--ios-label)]"
								>{entry.name || 'Group'}</span
							>
							{#if owner}
								<Button
									variant="plain"
									size="sm"
									label="Remove group {entry.name || i + 1}"
									onclick={() => detach(i)}
								>
									<span class="text-[var(--ios-red)]">Remove</span>
								</Button>
							{/if}
						</div>
						{#if entry.kind === 'shared' || entry.sourceId != null}
							<Toggle
								label="Customize (private to this item)"
								checked={entry.kind === 'isolated'}
								onchange={() => toggleCustomize(i)}
								disabled={!owner}
							/>
						{/if}
						{#if entry.kind === 'isolated'}
							<div class="mt-2 space-y-2">
								<input
									bind:value={entry.name}
									aria-label="Group name"
									placeholder="Group name"
									disabled={!owner}
									class="{rowInput} w-full"
								/>
								{#each entry.options as opt, k (k)}
									<div class="flex items-center gap-2">
										<input
											bind:value={opt.name}
											aria-label="Option {k + 1} name"
											placeholder="Option"
											disabled={!owner}
											class="{rowInput} flex-1"
										/>
										<input
											bind:value={opt.delta}
											aria-label="Option {k + 1} price change"
											inputmode="decimal"
											placeholder="±0.00"
											disabled={!owner}
											class="{rowInput} w-24"
										/>
										{#if owner}
											<IconButton
												icon="do_not_disturb_on"
												label="Remove option {k + 1}"
												tone="destructive"
												onclick={() => removeOpt(i, k)}
											/>
										{/if}
									</div>
								{/each}
								{#if owner}
									<div class="mt-1 flex">
										<Button variant="plain" size="sm" onclick={() => addOpt(i)}>
											<Icon name="add" size={20} />Add option
										</Button>
									</div>
								{/if}
							</div>
						{:else}
							<p class="mt-2 text-sm text-[var(--ios-label-secondary)]">
								Shared preset · {entry.options.length} options · syncs with the preset
							</p>
						{/if}
					</Card>
				{/each}
			</div>
			{#if owner}
				<div class="mt-1 flex flex-wrap gap-1">
					<Button
						variant="plain"
						size="sm"
						onclick={() => (pickerOpen = true)}
						disabled={attachablePresets.length === 0}
					>
						<Icon name="add" size={20} />Attach preset
					</Button>
					<Button variant="plain" size="sm" onclick={addOneOff}>
						<Icon name="add" size={20} />New one-off group
					</Button>
				</div>
			{/if}
		</section>

		{#if editingId != null && owner}
			<Button variant="destructive" onclick={remove}>Delete item</Button>
		{/if}
	</div>
</BottomSheet>
