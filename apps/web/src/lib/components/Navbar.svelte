<script lang="ts" module>
	export type NavMenu = 'tools' | null;
</script>

<script lang="ts">
	import { getTool } from '@concat/core';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from './BrandMark.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import ToolsMenu from './ToolsMenu.svelte';
	import { REPO_URL } from '#lib/site.js';
	import { onMount } from 'svelte';

	let { menu = $bindable(null), onsearch }: { menu: NavMenu; onsearch: () => void } = $props();

	const tool = $derived(page.params.slug ? getTool(page.params.slug) : undefined);
	const lost = $derived(page.status >= 400);
	const overview = $derived(page.route.id === '/' && !lost);

	const issueUrl = $derived.by(() => {
		const params = new URLSearchParams({
			template: 'bug_report.yml',
			title: tool && !lost ? `[${tool.name}] ` : '',
			page: tool && !lost ? `${tool.name} (${page.url.pathname})` : page.url.pathname
		});
		return `${REPO_URL}/issues/new?${params}`;
	});

	// Past a few pixels of scroll the bar condenses. Flagged on <html> so sticky offsets
	// elsewhere (which read --bar-h) follow the bar's height.
	let scrollY = $state(0);
	const scrolled = $derived(scrollY > 8);
	$effect(() => {
		document.documentElement.toggleAttribute('data-scrolled', scrolled);
	});

	let mod = $state('Ctrl');
	onMount(() => {
		if (/Mac|iPhone|iPad/.test(navigator.platform)) mod = '⌘';
	});

	const toggle = (m: Exclude<NavMenu, null>) => (menu = menu === m ? null : m);
	const close = () => (menu = null);

	// Hovering Tools with a mouse opens the menu, and leaving the button and the panel
	// closes it again. Short delays keep a pass across the bar from flashing the menu open,
	// and let the pointer cross the gap between the button and the panel. A click on a
	// hover-opened menu pins it, so it then stays until closed like a clicked one.
	// Touch and pen keep plain tap-to-toggle.
	let hoverOpened = false;
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	const OPEN_DELAY = 120;
	const CLOSE_DELAY = 220;

	function hoverIn(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		clearTimeout(hoverTimer);
		if (menu === 'tools') return;
		hoverTimer = setTimeout(() => {
			menu = 'tools';
			hoverOpened = true;
		}, OPEN_DELAY);
	}
	function hoverOut(e: PointerEvent) {
		if (e.pointerType !== 'mouse') return;
		clearTimeout(hoverTimer);
		if (!hoverOpened) return;
		hoverTimer = setTimeout(() => {
			if (hoverOpened) close();
		}, CLOSE_DELAY);
	}
	function clickTools() {
		clearTimeout(hoverTimer);
		if (menu === 'tools' && hoverOpened) hoverOpened = false;
		else toggle('tools');
	}
	$effect(() => {
		if (menu !== 'tools') hoverOpened = false;
	});
</script>

<svelte:window bind:scrollY />

<header class="bar" class:clear={overview && !scrolled && !menu}>
	<div class="bar-inner">
		<a class="brand" href={resolve('/')}><BrandMark size={26} />concat</a>

		<nav class="primary" aria-label="Main">
			<!-- Wraps only the button and its panel (the nav itself stretches across the bar),
			     so hovering the empty middle of the bar doesn't open the menu. -->
			<div class="hover-zone" role="presentation" onpointerenter={hoverIn} onpointerleave={hoverOut}>
			<button type="button" class="nav-btn" class:open={menu === 'tools'} aria-expanded={menu === 'tools'} aria-controls="tools-menu" onclick={clickTools}>
				Tools
				<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
			</button>
			{#if menu === 'tools'}
				<ToolsMenu id="tools-menu" onnavigate={close} />
			{/if}
			</div>

		</nav>

		<div class="actions">
			{#if !overview}
				<button type="button" class="search" onclick={onsearch} aria-label="Find a tool">
					<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
					<span class="search-text">Find a tool</span>
					<kbd aria-hidden="true">{mod} K</kbd>
				</button>
			{/if}

			<ThemeToggle />

			<a class="icon-btn github" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="Source code on GitHub" title="Source code on GitHub">
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path
						d="M8 .2a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.3.7.1-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.5 7.5 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.8-3.6 4 .3.3.6.8.6 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 .2z"
					/>
				</svg>
			</a>

			<span class="sep" aria-hidden="true"></span>

			<a class="icon-btn report" href={issueUrl} target="_blank" rel="noreferrer" title="Report an issue on GitHub">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" /><path d="M8 4.8v3.6M8 11h.01" /></svg>
				<span class="report-text">Report an issue</span>
			</a>

			<button
				type="button"
				class="icon-btn burger"
				aria-expanded={menu === 'tools'}
				aria-controls="tools-menu"
				aria-label={menu === 'tools' ? 'Close menu' : 'Open menu'}
				onclick={() => toggle('tools')}
			>
				{#if menu === 'tools'}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /></svg>
				{/if}
			</button>
		</div>
	</div>
</header>

<style>
	.bar {
		position: sticky;
		top: 0;
		z-index: 5;
		height: var(--bar-h);
		/* Gives back what the bar loses when it condenses, so the page below never shifts. */
		margin-bottom: calc(var(--bar-full) - var(--bar-h));
		/* Same side padding as .content in the layout, so the bar lines up with the page. */
		padding: 0 64px;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--card) 88%, transparent);
		backdrop-filter: blur(10px);
		transition:
			background-color 0.25s ease,
			border-color 0.25s ease,
			backdrop-filter 0.25s ease;
	}
	/* Home page before any scroll: let the hero grid run up behind the bar. */
	.bar.clear {
		border-bottom-color: transparent;
		background: transparent;
		backdrop-filter: none;
	}
	/* Not positioned: the tools menu anchors to .bar and spans the full width. */
	.bar-inner {
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: var(--page-w);
		height: 100%;
		margin: 0 auto;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 10px;
		margin-right: 10px;
		font-size: 17px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.hover-zone {
		display: contents;
	}
	.primary {
		display: flex;
		align-items: center;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}
	.nav-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		height: 34px;
		padding: 0 10px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		font: inherit;
		font-size: 13.5px;
		font-weight: 500;
		color: var(--muted);
		cursor: pointer;
		transition:
			background 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease,
			color 0.12s ease;
	}
	/* Same flat hover as the GitHub and theme buttons: no border, just a darker fill. */
	.nav-btn:hover,
	.nav-btn.open {
		background: var(--hover-soft);
		color: var(--text);
	}
	.chev {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.18s ease;
	}
	.open .chev {
		transform: rotate(180deg);
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 4px;
		flex: none;
	}
	.search {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		height: 36px;
		margin-right: 6px;
		padding: 0 8px 0 12px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		font-size: 13.5px;
		color: var(--faint);
		cursor: pointer;
		transition: border-color 0.12s ease;
	}
	.search:hover {
		border-color: var(--line-strong);
		color: var(--muted);
	}
	.search svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
	}
	.search-text {
		min-width: 96px;
		text-align: left;
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 20px;
		height: 20px;
		padding: 0 5px;
		border: 1px solid var(--line);
		border-radius: 5px;
		font-family: var(--font-mono);
		font-size: 11.5px;
		color: var(--faint);
	}

	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		min-width: 36px;
		height: 36px;
		padding: 0;
		border: 1px solid var(--gb-border);
		border-bottom-color: var(--gb-border-bottom);
		background: var(--gb-bg);
		box-shadow: var(--gb-shadow);
		border-radius: var(--radius-sm);
		color: var(--muted);
		cursor: pointer;
		transition:
			background 0.12s ease,
			border-color 0.12s ease,
			box-shadow 0.12s ease,
			color 0.12s ease;
	}
	.icon-btn:hover {
		border-color: var(--gb-border-hover);
		border-bottom-color: var(--gb-border-bottom-hover);
		background: var(--gb-bg-hover);
		color: var(--text);
	}
	.icon-btn:active,
	.icon-btn[aria-expanded='true'] {
		background: var(--gb-bg-active);
		box-shadow: var(--gb-shadow-active);
	}
	.icon-btn svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.report {
		padding: 0 10px;
		font-size: 13.5px;
		font-weight: 500;
	}
	/* GitHub and the theme toggle are flat icons; hover only darkens the background. */
	.icon-btn.github {
		border-color: transparent;
		background: transparent;
		box-shadow: none;
	}
	.icon-btn.github:hover {
		background: var(--hover-soft);
	}
	.github svg {
		fill: currentColor;
		stroke: none;
	}
	.sep {
		width: 1px;
		height: 20px;
		margin: 0 6px;
		background: var(--line);
	}
	.burger {
		display: none;
	}

	@media (max-width: 1200px) {
		.bar {
			padding: 0 40px;
		}
	}

	@media (max-width: 1100px) {
		.report-text,
		.sep {
			display: none;
		}
		.report {
			padding: 0;
		}
	}

	@media (max-width: 960px) {
		.bar {
			padding: 0 8px 0 20px;
		}
		.bar-inner {
			gap: 6px;
		}
		.brand {
			font-size: 16px;
		}
		.nav-btn {
			display: none;
		}
		.search {
			width: 40px;
			height: 40px;
			margin: 0;
			padding: 0;
			justify-content: center;
			border: 0;
			background: transparent;
			color: var(--muted);
		}
		.search-text,
		kbd {
			display: none;
		}
		.burger {
			display: inline-flex;
			width: 44px;
			height: 44px;
			color: var(--text);
		}
	}
</style>
