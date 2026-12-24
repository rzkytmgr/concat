<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';

	let { slug }: { slug: string } = $props();

	const favorite = $derived(prefs.favorites.includes(slug));

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(location.href);
			copied = true;
			clearTimeout(timer);
			timer = setTimeout(() => (copied = false), 1400);
		} catch {
			copied = false;
		}
	}
</script>

<button
	type="button"
	class="btn star"
	class:on={favorite}
	onclick={() => prefs.toggleFavorite(slug)}
	aria-pressed={favorite}
	title={favorite ? 'Remove from favorites' : 'Add to favorites'}
>
	<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>
	<span class="label">{favorite ? 'Favorited' : 'Favorite'}</span>
</button>
<button type="button" class="btn" class:done={copied} onclick={copyLink} title="Copy link to this tool">
	{#if copied}
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
	{:else}
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.8 9.2l2.4-2.4M5.6 7.6 4.3 8.9a2.3 2.3 0 0 0 3.3 3.3l1.3-1.3M10.4 8.4l1.3-1.3a2.3 2.3 0 0 0-3.3-3.3L7.1 5.1" /></svg>
	{/if}
	<span class="label" aria-live="polite">{copied ? 'Copied' : 'Copy link'}</span>
</button>

<style>
	.btn {
		height: 36px;
	}
	.star.on {
		background: var(--gb-bg-active);
		box-shadow: var(--gb-shadow-active);
	}
	.star.on svg {
		fill: #d4a017;
		stroke: #b8860b;
	}
	.done {
		color: var(--accent-ink, var(--text));
	}
	@media (max-width: 640px) {
		/* Icon only on phones; the title still names the action. */
		.btn {
			width: 44px;
			height: 44px;
			padding: 0;
		}
		.label {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
</style>
