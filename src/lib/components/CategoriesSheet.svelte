<script lang="ts">
	import { tick } from 'svelte';
	import BottomSheet from '$lib/components/ios/BottomSheet.svelte';
	import Button from '$lib/components/ios/Button.svelte';
	import IconButton from '$lib/components/ios/IconButton.svelte';
	import { showToast, errorMessage } from '$lib/components/ios/toast.svelte';
	import { ask } from '$lib/components/ios/confirm.svelte';
	import { isOwner } from '$lib/role.svelte';
	import {
		listCategories,
		createCategory,
		updateCategory,
		deleteCategory,
		type Category
	} from '$lib/api/categories';

	let { open = $bindable(false), onchanged }: { open?: boolean; onchanged?: () => void } = $props();

	const owner = $derived(isOwner());
	let cats = $state<Category[]>([]);
	let newName = $state('');
	// Inline rename (replaces window.prompt): one row at a time.
	let renamingId = $state<number | null>(null);
	let renameValue = $state('');
	let renameInput = $state<HTMLInputElement | null>(null);

	async function refresh() {
		try {
			cats = await listCategories();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	async function add() {
		if (!newName.trim()) return;
		try {
			await createCategory(newName.trim());
			newName = '';
			await refresh();
			onchanged?.();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	async function startRename(c: Category) {
		renamingId = c.id;
		renameValue = c.name;
		await tick();
		renameInput?.select();
	}
	async function commitRename(c: Category) {
		const name = renameValue.trim();
		renamingId = null;
		if (!name || name === c.name) return;
		try {
			await updateCategory(c.id, name);
			await refresh();
			onchanged?.();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	async function remove(c: Category) {
		if (
			!(await ask({
				title: `Delete "${c.name}"?`,
				message: 'Its items become uncategorized.'
			}))
		)
			return;
		try {
			await deleteCategory(c.id);
			await refresh();
			onchanged?.();
		} catch (e) {
			showToast(errorMessage(e), 'error');
		}
	}
	$effect(() => {
		if (open) {
			renamingId = null;
			refresh();
		}
	});

	const field =
		'h-11 min-w-0 flex-1 rounded-xl bg-[var(--ios-fill)] px-3 text-[var(--ios-label)] outline-none placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)]';
</script>

<BottomSheet bind:open title="Categories" closeLabel="Done">
	<div class="space-y-3 pb-2">
		{#if owner}
			<form
				class="flex gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					add();
				}}
			>
				<input
					bind:value={newName}
					aria-label="New category name"
					placeholder="New category"
					class={field}
				/>
				<Button variant="tinted" type="submit">Add</Button>
			</form>
		{/if}
		<div class="overflow-hidden rounded-2xl bg-[var(--ios-card)]">
			{#each cats as c (c.id)}
				<div
					class="flex min-h-11 items-center justify-between gap-2 border-b border-[var(--ios-separator)] px-4 py-1 last:border-0"
				>
					{#if renamingId === c.id}
						<form
							class="flex flex-1 items-center gap-2 py-1"
							onsubmit={(e) => {
								e.preventDefault();
								commitRename(c);
							}}
						>
							<input
								bind:this={renameInput}
								bind:value={renameValue}
								aria-label="Category name"
								class={field}
								onkeydown={(e) => {
									// Escape cancels the rename only, not the whole sheet.
									if (e.key === 'Escape') {
										e.preventDefault();
										renamingId = null;
									}
								}}
							/>
							<Button size="sm" type="submit">Save</Button>
						</form>
					{:else}
						<span class="min-w-0 truncate text-[var(--ios-label)]">{c.name}</span>
						{#if owner}
							<div class="flex shrink-0">
								<Button variant="plain" size="sm" onclick={() => startRename(c)}>Rename</Button>
								<IconButton
									icon="delete"
									label="Delete {c.name}"
									tone="destructive"
									onclick={() => remove(c)}
								/>
							</div>
						{/if}
					{/if}
				</div>
			{:else}
				<p class="px-4 py-3 text-sm text-[var(--ios-label-secondary)]">No categories yet.</p>
			{/each}
		</div>
	</div>
</BottomSheet>
