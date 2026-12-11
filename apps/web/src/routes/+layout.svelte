<script lang="ts">
	import '../app.css';
	import { asset, resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import { GOOGLE_VERIFICATION } from '#lib/site.js';
	import Navbar from '#lib/components/Navbar.svelte';
	import CommandPalette from '#lib/components/CommandPalette.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import { onMount } from 'svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let menuOpen = $state(false);
	const close = () => (menuOpen = false);

	afterNavigate(close);

	function setPanel(closed: boolean) {
		const root = document.documentElement;
		if (closed) root.dataset.sidebar = 'closed';
		else delete root.dataset.sidebar;
		try {
			if (closed) localStorage.removeItem('sidebar');
			else localStorage.setItem('sidebar', 'open');
		} catch {
		}
	}

	let paletteOpen = $state(false);
	onMount(() => prefs.load());

	function openSearch() {
		const filter = document.querySelector<HTMLInputElement>('.filter input[type="search"]');
		if (filter) {
			filter.focus();
			filter.select();
			return;
		}
		menuOpen = false;
		paletteOpen = true;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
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

	function hide() {
		if (matchMedia('(max-width: 960px)').matches) close();
		else setPanel(true);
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

<div class="shell" class:menu-open={menuOpen}>
	<aside class="aside">
		<Sidebar onnavigate={close} onhide={hide} onexpand={() => setPanel(false)} />
	</aside>
	<button class="scrim" aria-label="Close menu" tabindex="-1" onclick={close}></button>

	<div class="main">
		<Navbar {menuOpen} onmenu={() => (menuOpen = true)} onsearch={openSearch} />

		<main class="content">
			<div class="inner">
				{@render children()}
			</div>
		</main>
	</div>
</div>

<style>
	.shell {
		--aside-w: 280px;
		display: grid;
		grid-template-columns: var(--aside-w) minmax(0, 1fr);
		min-height: 100dvh;
		transition: grid-template-columns 0.22s ease;
	}
	.aside {
		position: sticky;
		top: 0;
		height: 100dvh;
		overflow: hidden;
	}
	.aside > :global(nav) {
		width: 280px;
	}
	.scrim {
		display: none;
	}
	.main {
		min-width: 0;
	}

	.content {
		padding: 48px 64px 120px;
	}
	.inner {
		max-width: 1120px;
		margin: 0 auto;
	}

	@media (min-width: 961px) {
		:global(html[data-sidebar='closed']) .shell {
			--aside-w: 64px;
		}
		:global(html[data-sidebar='closed']) .aside > :global(nav) {
			width: 64px;
		}
	}

	@media (max-width: 1200px) {
		.content {
			padding: 40px 40px 96px;
		}
	}

	@media (max-width: 960px) {
		.shell {
			grid-template-columns: 1fr;
		}
		.aside > :global(nav) {
			width: 100%;
		}
		.aside {
			position: fixed;
			inset: 0 auto 0 0;
			z-index: 20;
			width: min(var(--aside-w), 86vw);
			transform: translateX(-100%);
			visibility: hidden;
			transition:
				transform 0.22s ease,
				visibility 0s linear 0.22s;
		}
		.menu-open .aside {
			transform: none;
			visibility: visible;
			box-shadow: 0 0 40px rgb(0 0 0 / 0.18);
			transition: transform 0.22s ease;
		}
		.menu-open .scrim {
			display: block;
			position: fixed;
			inset: 0;
			z-index: 10;
			border: 0;
			background: rgb(20 18 12 / 0.35);
		}
		.content {
			padding: 32px 20px 80px;
		}
	}
</style>
