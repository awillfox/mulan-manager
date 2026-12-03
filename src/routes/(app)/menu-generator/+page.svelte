<script lang="ts">
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import TextField from '$lib/components/ios/TextField.svelte';
	import Spinner from '$lib/components/ios/Spinner.svelte';
	import Skeleton from '$lib/components/ios/Skeleton.svelte';
	import EmptyState from '$lib/components/ios/EmptyState.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { reduced } from '$lib/motion';
	import { isOwner } from '$lib/role.svelte';
	import { PARENT } from '$lib/nav';
	import { SvelteSet } from 'svelte/reactivity';
	import { dndzone } from 'svelte-dnd-action';
	import { listMenus, reorderMenus, type Menu } from '$lib/api/menus';
	import { listCategories, type Category } from '$lib/api/categories';
	import { getSettings } from '$lib/api/settings';
	import { buildMenuSheet, filterExcluded, type Branding } from '$lib/menu-pdf/model';
	import { buildDocDefinition, generatePdf, formatBaht, columnLabel } from '$lib/menu-pdf/pdf';
	import { buildMenuWorkbook } from '$lib/menu-pdf/xlsx';
	import {
		partialRows,
		applyOverrides,
		movePrice,
		type Overrides,
		type PartialRow
	} from '$lib/menu-pdf/overrides';

	let loading = $state(true);
	let err = $state('');
	let menus = $state<Menu[]>([]);
	let categories = $state<Category[]>([]);

	let brand = $state<Branding>({
		title: '',
		tagline: 'Since 2016',
		subtitle: '',
		hours: 'Open daily · 8am – 6pm',
		footer: 'All prices in Thai Baht (฿)',
		background: '#f3ead8'
	});

	let previewUrl = $state('');
	let generating = $state(false);
	let blob = $state<Blob | null>(null);
	let runToken = 0;
	let committing = $state(false);

	// PATCH /menus/reorder is owner-only; staff can still build the PDF.
	const owner = $derived(isOwner());

	async function load() {
		loading = true;
		err = '';
		try {
			const [m, c, s] = await Promise.all([listMenus(), listCategories(), getSettings()]);
			menus = m;
			categories = c;
			brand.title = s.shop_name || 'Menu';
		} catch (e) {
			err = errorMessage(e);
		} finally {
			loading = false;
		}
	}
	$effect(() => {
		load();
	});

	const sheet = $derived(buildMenuSheet(menus, categories));
	const hasItems = $derived(sheet.sections.length > 0);

	// Generator-only reassignment of partially-filled variant prices between the
	// shared Hot/Iced/Frappé columns (never touches the backend).
	let overrides = $state<Overrides>({});
	const effectiveSheet = $derived(applyOverrides(sheet, overrides));
	const partials = $derived(partialRows(sheet));

	// Generator-only: menu ids hidden from the PDF (never sent to the backend,
	// not persisted). The Excel export deliberately ignores this.
	const excluded = new SvelteSet<number>();
	function toggleExcluded(id: number) {
		if (excluded.has(id)) excluded.delete(id);
		else excluded.add(id);
	}
	const pdfSheet = $derived(filterExcluded(effectiveSheet, excluded));
	// Items exist, but every one is hidden from the PDF → nothing to render.
	const pdfEmpty = $derived(hasItems && pdfSheet.sections.length === 0);

	// Price/column cells for a row, looked up by menu id off the effective sheet.
	const rowById = $derived(
		new Map(
			effectiveSheet.sections.flatMap((s) =>
				s.rows.map((r) => [r.id, { columns: s.columns, row: r }] as const)
			)
		)
	);

	// Partial rows (need the ‹ ›/place price controls), looked up by menu id.
	const partialById = $derived(new Map(partials.map((p) => [p.key, p])));

	// One drag group per category (categories in order, then uncategorised),
	// each holding its menus sorted by (sort_order, name). Rebuilt whenever the
	// menu list changes; mutated in place during a drag.
	type Group = { key: number | null; title: string; items: Menu[] };
	let groups = $state<Group[]>([]);
	$effect(() => {
		const order = (a: Menu, b: Menu) => a.sort_order - b.sort_order || a.name.localeCompare(b.name);
		const active = menus.filter((m) => m.active);
		const next: Group[] = [];
		for (const c of categories) {
			const items = active.filter((m) => m.category_id === c.id).sort(order);
			if (items.length) next.push({ key: c.id, title: c.name, items });
		}
		const other = active.filter((m) => m.category_id == null).sort(order);
		if (other.length) next.push({ key: null, title: 'Other', items: other });
		groups = next;
	});

	function handleSort(gi: number, e: CustomEvent<{ items: Menu[] }>) {
		groups[gi].items = e.detail.items;
	}

	async function commitOrder(gi: number) {
		committing = true;
		try {
			const g = groups[gi];
			const ids = g.items.map((m) => m.id);
			// Optimistic: reflect the new order locally so the preview updates now.
			menus = menus.map((m) => {
				const idx = ids.indexOf(m.id);
				return idx >= 0 ? { ...m, sort_order: idx + 1 } : m;
			});
			try {
				await reorderMenus(g.key, ids);
				menus = await listMenus();
			} catch (err) {
				showToast(errorMessage(err), 'error');
				try {
					menus = await listMenus(); // best-effort reconcile
				} catch {
					// keep the optimistic order; the next load reconciles
				}
			}
		} finally {
			committing = false;
		}
	}

	function move(key: number, base: (number | null)[], from: number, to: number) {
		overrides = { ...overrides, [key]: movePrice(overrides[key] ?? base, from, to) };
	}

	// Place a flat-priced item's single price into a chosen column.
	function place(p: PartialRow, col: number, value: number) {
		const arr: (number | null)[] = p.columns.map(() => null);
		arr[col] = value;
		overrides = { ...overrides, [p.key]: arr };
	}

	// Drop the override for a row (back to its original placement / flat price).
	function clearRow(key: number) {
		const next = { ...overrides };
		delete next[key];
		overrides = next;
	}

	// Regenerate the preview (debounced) whenever the data, branding, or overrides change.
	$effect(() => {
		if (!hasItems) return;
		if (pdfEmpty) {
			previewUrl = '';
			blob = null;
			generating = false;
			return;
		}
		const doc = buildDocDefinition(pdfSheet, { ...brand });
		generating = true;
		const timer = setTimeout(async () => {
			const myToken = ++runToken;
			try {
				const out = await generatePdf(doc);
				if (myToken !== runToken) return;
				previewUrl = out.dataUrl;
				blob = out.blob;
			} catch (e) {
				if (myToken !== runToken) return;
				showToast(errorMessage(e), 'error');
			} finally {
				if (myToken === runToken) generating = false;
			}
		}, 400);
		return () => clearTimeout(timer);
	});

	function saveBlob(b: Blob, filename: string) {
		const url = URL.createObjectURL(b);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		a.click();
		URL.revokeObjectURL(url);
	}

	function download() {
		if (!blob) return;
		saveBlob(blob, 'menu.pdf');
	}

	let exporting = $state(false);
	async function downloadXlsx() {
		exporting = true;
		try {
			const wb = await buildMenuWorkbook(effectiveSheet);
			saveBlob(wb, 'menu.xlsx');
		} catch (e) {
			showToast(errorMessage(e), 'error');
		} finally {
			exporting = false;
		}
	}
</script>

<NavBar title="Menu Generator" back={PARENT['/menu-generator']} />

<div class="px-4 pt-1 pb-6">
	{#if loading}
		<Skeleton rows={8} />
	{:else if err}
		<EmptyState icon="error" title="Couldn't load menus" subtitle={err}>
			{#snippet action()}<Button variant="tinted" onclick={load}>Try again</Button>{/snippet}
		</EmptyState>
	{:else if !hasItems}
		<EmptyState
			icon="local_cafe"
			title="No active menu items"
			subtitle="Add active items to generate a menu."
		/>
	{:else}
		<div class="grid gap-6 expanded:grid-cols-2 expanded:items-start">
			<div class="space-y-6">
				<section aria-labelledby="brand-h">
					<h2 id="brand-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
						Branding
					</h2>
					<Card>
						<div class="space-y-4">
							<TextField label="Title" bind:value={brand.title} placeholder="TH Gallery & Café" />
							<TextField label="Tagline" bind:value={brand.tagline} placeholder="Since 2016" />
							<TextField
								label="Subtitle"
								bind:value={brand.subtitle}
								placeholder="Gallery & Café"
							/>
							<TextField
								label="Hours"
								bind:value={brand.hours}
								placeholder="Open daily · 8am – 6pm"
							/>
							<TextField
								label="Footer note"
								bind:value={brand.footer}
								placeholder="All prices in Thai Baht (฿)"
							/>
							<label class="flex min-h-11 items-center justify-between">
								<span class="text-[var(--ios-label)]">Background</span>
								<input
									type="color"
									bind:value={brand.background}
									class="h-11 w-16 rounded-lg border border-[var(--ios-separator)] bg-transparent"
									aria-label="PDF background color"
								/>
							</label>
						</div>
					</Card>
				</section>

				<section aria-labelledby="items-h">
					<h2 id="items-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
						Items
					</h2>
					<Card padded={false}>
						<p class="px-3 pt-3 text-xs text-[var(--ios-label-secondary)]">
							{#if owner}Drag the handle to reorder within a category.{/if}
							Tap the eye to hide an item from the PDF (the Excel export always includes everything).
							Use the arrows to move a variant price between empty columns, or tap a faint price to place
							a flat item into a column.
						</p>
						{#each groups as g, gi (g.key ?? 'other')}
							{@const cols =
								g.items.map((m) => rowById.get(m.id)?.columns ?? []).find((c) => c.length > 0) ??
								[]}
							<h3
								class="px-3 pt-3 pb-1 text-xs font-semibold tracking-wide text-[var(--ios-label-secondary)] uppercase"
							>
								{g.title}
							</h3>
							{#if cols.length > 0}
								<div
									class="flex items-center gap-2 px-3 pb-1 text-[11px] tracking-wide text-[var(--ios-label-secondary)] uppercase"
									aria-hidden="true"
								>
									{#if owner}<span class="w-6"></span>{/if}
									<span class="flex-1"></span>
									<div class="flex items-center gap-1">
										{#each cols as c (c)}
											<span class="w-14 text-right">{columnLabel(c)}</span>
										{/each}
									</div>
									<span class="w-11"></span>
								</div>
							{/if}
							<ul
								class="divide-y divide-[var(--ios-separator)]"
								use:dndzone={{
									items: g.items,
									flipDurationMs: reduced() ? 0 : 150,
									dropTargetStyle: {},
									dropFromOthersDisabled: true,
									dragDisabled: committing || !owner
								}}
								onconsider={(e) => handleSort(gi, e)}
								onfinalize={(e) => {
									handleSort(gi, e);
									commitOrder(gi);
								}}
							>
								{#each g.items as m (m.id)}
									{@const hidden = excluded.has(m.id)}
									{@const partial = partialById.get(m.id)}
									{@const info = rowById.get(m.id)}
									{@const cur = partial ? (overrides[m.id] ?? partial.prices) : null}
									<li class="flex items-center gap-2 px-3 py-0.5" class:opacity-50={hidden}>
										{#if owner}
											<Icon
												name="drag_indicator"
												size={20}
												class="w-6 shrink-0 cursor-grab text-[var(--ios-label-secondary)]"
											/>
										{/if}
										<span class="min-w-0 flex-1 text-[var(--ios-label)]" class:line-through={hidden}
											>{m.name}</span
										>
										<div class="flex items-center gap-1 text-sm tabular-nums">
											{#if partial && cur}
												{#each partial.columns as col, ci (col)}
													{@const v = cur[ci]}
													<span class="flex w-14 items-center justify-end">
														{#if v != null}
															{#if ci > 0 && cur[ci - 1] == null}
																<button
																	type="button"
																	class="flex h-11 w-6 items-center justify-center rounded-md text-[var(--ios-blue)] active:bg-[var(--ios-fill)]"
																	aria-label={`Move ${m.name} ${col} price left`}
																	onclick={() => move(m.id, partial.prices, ci, ci - 1)}
																	><Icon name="chevron_left" size={18} /></button
																>
															{/if}
															<span class="text-[var(--ios-label)]">{formatBaht(v)}</span>
															{#if ci < partial.columns.length - 1 && cur[ci + 1] == null}
																<button
																	type="button"
																	class="flex h-11 w-6 items-center justify-center rounded-md text-[var(--ios-blue)] active:bg-[var(--ios-fill)]"
																	aria-label={`Move ${m.name} ${col} price right`}
																	onclick={() => move(m.id, partial.prices, ci, ci + 1)}
																	><Icon name="chevron_right" size={18} /></button
																>
															{/if}
														{:else if partial.single != null && cur.every((x) => x == null)}
															<button
																type="button"
																class="min-h-11 rounded px-1 text-xs text-[var(--ios-label-secondary)] underline decoration-dotted active:bg-[var(--ios-fill)]"
																aria-label={`Place ${m.name} price in ${col}`}
																onclick={() => place(partial, ci, partial.single ?? 0)}
																>{formatBaht(partial.single)}</button
															>
														{:else}
															<span class="text-[var(--ios-label-tertiary)]">·</span>
														{/if}
													</span>
												{/each}
												{#if m.id in overrides}
													<button
														type="button"
														class="min-h-11 px-1 text-xs font-medium text-[var(--ios-blue)]"
														onclick={() => clearRow(m.id)}>Reset</button
													>
												{/if}
											{:else if info}
												{#if info.columns.length === 0}
													<span class="w-14 text-right text-[var(--ios-label-secondary)]"
														>{info.row.single == null ? '' : formatBaht(info.row.single)}</span
													>
												{:else}
													{#each info.columns, ci (ci)}
														<span class="w-14 text-right text-[var(--ios-label-secondary)]"
															>{info.row.prices[ci] == null
																? '·'
																: formatBaht(info.row.prices[ci]!)}</span
														>
													{/each}
												{/if}
											{/if}
										</div>
										<IconButton
											icon={hidden ? 'visibility_off' : 'visibility'}
											tone="label"
											pressed={hidden}
											label={hidden ? `Show ${m.name} in PDF` : `Hide ${m.name} from PDF`}
											onclick={() => toggleExcluded(m.id)}
										/>
									</li>
								{/each}
							</ul>
						{/each}
					</Card>
				</section>
			</div>

			<section aria-labelledby="preview-h" class="expanded:sticky expanded:top-16">
				<h2 id="preview-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
					Preview
				</h2>
				<Card padded={false}>
					<div class="relative">
						{#if pdfEmpty}
							<div
								class="flex h-[70vh] items-center justify-center px-6 text-center text-sm text-[var(--ios-label-secondary)]"
							>
								All items are hidden from the PDF. Show at least one item to preview or download.
							</div>
						{:else if previewUrl}
							<iframe title="Menu preview" src={previewUrl} class="h-[70vh] w-full rounded-xl"
							></iframe>
						{:else}
							<div class="flex h-[70vh] items-center justify-center"><Spinner /></div>
						{/if}
						{#if generating && previewUrl}
							<div
								class="absolute top-3 right-3 rounded-full bg-[var(--ios-card)]/80 px-3 py-1 text-xs text-[var(--ios-label-secondary)]"
								role="status"
							>
								Updating…
							</div>
						{/if}
					</div>
				</Card>
			</section>
		</div>
	{/if}
</div>

{#if !loading && !err && hasItems}
	<!-- Sticky above the tab bar (compact) / at the bottom edge (expanded). -->
	<div
		class="sticky bottom-[calc(var(--tab-h)+env(safe-area-inset-bottom))] z-20 border-t border-[var(--ios-separator)] bg-[var(--ios-nav-blur)] px-4 py-3 backdrop-blur-xl expanded:bottom-0"
		style="-webkit-backdrop-filter: blur(20px)"
	>
		<div class="flex justify-end gap-2">
			<Button variant="tinted" onclick={downloadXlsx} disabled={exporting}>
				{exporting ? 'Exporting…' : 'Download Excel'}
			</Button>
			<Button onclick={download} disabled={!blob || generating}>
				{generating ? 'Generating…' : 'Download PDF'}
			</Button>
		</div>
	</div>
{/if}
