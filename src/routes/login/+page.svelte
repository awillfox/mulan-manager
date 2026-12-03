<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '$lib/components/ios/Icon.svelte';
	let { form } = $props();
	let submitting = $state(false);
	// bind:value (not value=) so text typed before hydration is kept; refills
	// from the action's echo after a failed submit.
	let username = $derived(form?.username ?? '');

	const field =
		'h-12 w-full rounded-xl bg-[var(--ios-card)] px-4 text-[var(--ios-label)] ring-1 ring-[var(--ios-separator)] outline-none ring-inset placeholder:text-[var(--ios-label-tertiary)] focus:ring-2 focus:ring-[var(--ios-blue)]';
</script>

<main class="flex min-h-screen items-center justify-center bg-[var(--ios-grouped-bg)] px-6">
	<div class="w-full max-w-sm">
		<div
			class="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--ios-primary)] text-[var(--ios-on-primary)]"
		>
			<Icon name="local_cafe" size={32} filled />
		</div>
		<h1 class="mb-1 text-center text-3xl font-bold text-[var(--ios-label)]">Mulan Manager</h1>
		<p class="mb-8 text-center text-[var(--ios-label-secondary)]">Sign in to continue</p>

		<form
			method="POST"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					await update();
					submitting = false;
				};
			}}
			class="space-y-4"
		>
			{#if form?.error}
				<p
					role="alert"
					class="flex items-start gap-2 rounded-xl bg-[var(--ios-red-soft)] px-4 py-3 text-sm text-[var(--ios-red)]"
				>
					<Icon name="error" size={18} filled class="mt-px shrink-0" />{form.error}
				</p>
			{/if}
			<div>
				<label for="username" class="mb-1 block text-sm text-[var(--ios-label-secondary)]"
					>Username</label
				>
				<input
					id="username"
					name="username"
					autocomplete="username"
					autocapitalize="none"
					spellcheck="false"
					placeholder="Username"
					bind:value={username}
					class={field}
				/>
			</div>
			<div>
				<label for="password" class="mb-1 block text-sm text-[var(--ios-label-secondary)]"
					>Password</label
				>
				<input
					id="password"
					name="password"
					type="password"
					autocomplete="current-password"
					placeholder="Password"
					class={field}
				/>
			</div>
			<button
				type="submit"
				disabled={submitting}
				class="h-12 w-full rounded-xl bg-[var(--ios-primary)] font-semibold text-[var(--ios-on-primary)] transition active:scale-[0.98] disabled:opacity-50"
			>
				{submitting ? 'Signing in…' : 'Sign In'}
			</button>
		</form>
	</div>
</main>
