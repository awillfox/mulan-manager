<script lang="ts">
	import { ICONS, type IconName } from '$lib/icons/registry';

	let {
		name,
		size = 24,
		filled = false,
		label,
		class: klass = ''
	}: {
		name: IconName;
		size?: number;
		/** Filled variant = active/selected state (outline is the default). */
		filled?: boolean;
		/** Set only for an icon that carries meaning on its own; else decorative. */
		label?: string;
		class?: string;
	} = $props();

	const d = $derived(ICONS[name][filled ? 1 : 0]);
</script>

<svg
	viewBox="0 -960 960 960"
	width={size}
	height={size}
	fill="currentColor"
	class="shrink-0 {klass}"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	focusable="false"><path {d} /></svg
>
