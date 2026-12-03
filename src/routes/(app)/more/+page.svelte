<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { env } from '$env/dynamic/public';
	import NavBar from '$lib/components/ios/NavBar.svelte';
	import Card from '$lib/components/ios/Card.svelte';
	import Icon from '$lib/components/ios/Icon.svelte';
	import { bookymanLoginUrl } from '$lib/bookyman';
	import { openChangePassword } from '$lib/components/account.svelte';
	import { STORE, DISPLAY, type NavItem } from '$lib/nav';

	// Spec §2.1: Orders is a tab; Option groups / Discounts / Print menu live
	// under Menu. More keeps account, store admin, customer display and apps.
	const groups: { title: string; items: NavItem[] }[] = [
		{ title: 'Store', items: STORE },
		{ title: 'Customer display', items: DISPLAY }
	];
	const music = bookymanLoginUrl(env.PUBLIC_BOOKYMAN_URL, env.PUBLIC_BOOKYMAN_KEY);
	const user = $derived(page.data.user as { name: string; role: string } | null);

	const row =
		'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-[var(--ios-label)] hover:bg-[color-mix(in_srgb,var(--ios-card),var(--ios-label)_4%)] active:bg-[var(--ios-fill)]';
</script>

<NavBar title="More" />

<div class="space-y-6 px-4 pt-1 pb-6">
	<section aria-labelledby="acct-h">
		<h2 id="acct-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
			Account
		</h2>
		<Card padded={false}>
			{#if user}
				<div class="flex items-center gap-3 border-b border-[var(--ios-separator)] px-4 py-3">
					<span
						class="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ios-fill)] text-[var(--ios-label-secondary)]"
					>
						<Icon name="person" size={24} />
					</span>
					<div class="min-w-0">
						<p class="truncate font-semibold text-[var(--ios-label)]">{user.name}</p>
						<p class="text-sm text-[var(--ios-label-secondary)] capitalize">{user.role}</p>
					</div>
				</div>
			{/if}
			<button
				type="button"
				onclick={openChangePassword}
				class="{row} border-b border-[var(--ios-separator)]"
			>
				<Icon name="key" size={22} class="text-[var(--ios-blue)]" />
				<span class="flex-1">Change password</span>
				<Icon name="chevron_right" size={20} class="text-[var(--ios-label-secondary)]" />
			</button>
			<form method="POST" action="/logout">
				<button type="submit" class="{row} text-[var(--ios-red)]">
					<Icon name="logout" size={22} />Sign out
				</button>
			</form>
		</Card>
	</section>

	{#each groups as group (group.title)}
		<section aria-label={group.title}>
			<h2 class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
				{group.title}
			</h2>
			<Card padded={false}>
				{#each group.items as item, i (item.href)}
					<a
						href={resolve(item.href as Pathname)}
						class="{row} {i < group.items.length - 1
							? 'border-b border-[var(--ios-separator)]'
							: ''}"
					>
						<Icon name={item.icon} size={22} class="text-[var(--ios-blue)]" />
						<span class="flex-1">{item.label}</span>
						<Icon name="chevron_right" size={20} class="text-[var(--ios-label-secondary)]" />
					</a>
				{/each}
			</Card>
		</section>
	{/each}

	<section aria-labelledby="apps-h">
		<h2 id="apps-h" class="mb-2 px-1 text-sm font-medium text-[var(--ios-label-secondary)]">
			Apps
		</h2>
		<Card padded={false}>
			<!-- eslint-disable svelte/no-navigation-without-resolve -- external magic-link URL, not an app route -->
			<a href={music} rel="noreferrer" class={row}>
				<Icon name="music_note" size={22} class="text-[var(--ios-blue)]" />
				<span class="flex-1">Music player</span>
				<Icon
					name="open_in_new"
					size={18}
					label="Opens another site"
					class="text-[var(--ios-label-secondary)]"
				/>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</Card>
	</section>
</div>
