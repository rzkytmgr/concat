<script lang="ts">
	import '../app.css';
	import '../workspace.css';
	import { asset } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { GOOGLE_VERIFICATION, workspaceTools } from '#lib/site.js';
	import { page } from '$app/state';
	import Navbar, { type NavMenu } from '#lib/components/Navbar.svelte';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Workspace tools (an editor-style page) use the whole window width, navbar included.
	const wide = $derived(page.status < 400 && !!page.params.slug && workspaceTools.has(page.params.slug));

	let menu = $state<NavMenu>(null);
	const close = () => (menu = null);

	afterNavigate(close);

	let paletteOpen = $state(false);
	onMount(() => prefs.load());

	function openSearch() {
		menu = null;
		const filter = document.querySelector<HTMLInputElement>('.filter input[type="search"]');
		if (filter) {
			filter.focus();
			filter.select();
			return;
		}
		paletteOpen = true;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape' && menu) {
			const owners = document.querySelectorAll<HTMLElement>(`[aria-controls="${menu}-menu"]`);
			close();
			[...owners].find((el) => el.offsetParent)?.focus();
		}
		const typing = (e.target as HTMLElement).matches('input, textarea, select, [contenteditable]');
		if (e.key === '/' && !typing && !paletteOpen) {
			e.preventDefault();
			openSearch();
		}
		if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey) {
			e.preventDefault();
			if (paletteOpen) paletteOpen = false;
			else openSearch();
		}
	}
</script>

<svelte:head>
	<link rel="icon" href={asset('favicon.ico')} sizes="32x32" />
	<link rel="icon" href={asset('favicon.svg')} type="image/svg+xml" />
	<link rel="apple-touch-icon" href={asset('apple-touch-icon.png')} />
	<link rel="manifest" href={asset('manifest.webmanifest')} />
	{#if GOOGLE_VERIFICATION}<meta name="google-site-verification" content={GOOGLE_VERIFICATION} />{/if}
	<meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)" />
	<meta name="theme-color" content="#171717" media="(prefers-color-scheme: dark)" />
</svelte:head>

<svelte:window {onkeydown} />

<CommandPalette bind:open={paletteOpen} />

{#if menu}
	<button class="scrim" class:dim={menu === 'tools'} aria-label="Close menu" tabindex="-1" onclick={close}></button>
{/if}

<div class="shell" class:wide>
	<Navbar bind:menu onsearch={openSearch} />

	<main class="content" class:full={wide}>
		<div class="inner">
			{@render children()}
		</div>
	</main>

	<Footer />
</div>

<style>
	.shell {
		min-height: 100dvh;
	}
	.scrim {
		position: fixed;
		inset: var(--bar-h) 0 0 0;
		z-index: 4;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: default;
	}
	.scrim.dim {
		background: rgb(20 18 12 / 0.22);
	}

	.content {
		overflow-x: clip;
		padding: 48px 64px 120px;
	}
	.inner {
		max-width: var(--page-w);
		margin: 0 auto;
	}
	.shell.wide {
		--page-w: 100%;
	}
	/* The workspace runs edge to edge; the navbar keeps only a small inset to match it. */
	.shell.wide :global(header.bar) {
		padding-inline: 20px;
	}
	.content.full {
		padding: 0;
	}

	@media (max-width: 1200px) {
		.content {
			padding: 40px 40px 96px;
		}
	}

	@media (max-width: 960px) {
		.content {
			padding: 32px 20px 80px;
		}
	}
</style>
