<script lang="ts">
	import { categories, getTool } from '@concat/core';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BrandMark from './BrandMark.svelte';
	import ThemeToggle from './ThemeToggle.svelte';
	import { REPO_URL } from '#lib/site.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import { onMount } from 'svelte';

	let { menuOpen, onmenu, onsearch }: { menuOpen: boolean; onmenu: () => void; onsearch: () => void } = $props();

	const tool = $derived(page.params.slug ? getTool(page.params.slug) : undefined);
	const category = $derived(categories.find((c) => c.id === (tool ? tool.category : page.params.id)));
	const lost = $derived(page.status >= 400);
	const overview = $derived(page.route.id === '/' && !lost);

	const favorite = $derived(tool ? prefs.favorites.includes(tool.slug) : false);
	const issueUrl = $derived.by(() => {
		const params = new URLSearchParams({
			template: 'bug_report.yml',
			title: tool && !lost ? `[${tool.name}] ` : '',
			page: tool && !lost ? `${tool.name} (${page.url.pathname})` : page.url.pathname
		});
		return `${REPO_URL}/issues/new?${params}`;
	});

	let mod = $state('Ctrl');
	onMount(() => {
		if (/Mac|iPhone|iPad/.test(navigator.platform)) mod = '⌘';
	});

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

<header class="bar">
	<button type="button" class="icon-btn menu" aria-expanded={menuOpen} aria-label="Open menu" onclick={onmenu}>
		<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /></svg>
	</button>
	<a class="brand" href={resolve('/')}><BrandMark size={24} />concat</a>

	<nav class="crumbs" aria-label="Breadcrumb">
		{#if tool && !lost}
			<a href={resolve('/')}>All tools</a>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
			{#if category}<a href={resolve('/category/[id]', { id: category.id }) + '/'}>{category.name}</a>{/if}
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
			<span class="here" aria-current="page">{tool.name}</span>
		{:else if category && !lost}
			<a href={resolve('/')}>All tools</a>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
			<span class="here" aria-current="page">{category.name}</span>
		{:else if lost}
			<a href={resolve('/')}>All tools</a>
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
			<span class="here" aria-current="page">Not found</span>
		{:else}
			<span class="here" aria-current="page">All tools</span>
		{/if}
	</nav>

	<div class="actions">
		{#if !overview}
			<button type="button" class="search" onclick={onsearch} aria-label="Find a tool">
				<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5" /><path d="M10.5 10.5 14 14" /></svg>
				<span class="search-text">Find a tool</span>
				<kbd aria-hidden="true">{mod} K</kbd>
			</button>
		{/if}

		{#if tool && !lost}
			<button
				type="button"
				class="icon-btn star"
				class:on={favorite}
				onclick={() => prefs.toggleFavorite(tool.slug)}
				aria-pressed={favorite}
				aria-label={favorite ? 'Remove from favorites' : 'Add to favorites'}
				title={favorite ? 'Remove from favorites' : 'Add to favorites'}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" /></svg>
			</button>
			<button
				type="button"
				class="icon-btn"
				class:done={copied}
				onclick={copyLink}
				aria-label={copied ? 'Link copied' : 'Copy link to this tool'}
				title={copied ? 'Link copied' : 'Copy link to this tool'}
			>
				{#if copied}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.8 9.2l2.4-2.4M5.6 7.6 4.3 8.9a2.3 2.3 0 0 0 3.3 3.3l1.3-1.3M10.4 8.4l1.3-1.3a2.3 2.3 0 0 0-3.3-3.3L7.1 5.1" /></svg>
				{/if}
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
	</div>
</header>

<style>
	.bar {
		position: sticky;
		top: 0;
		z-index: 5;
		display: flex;
		align-items: center;
		gap: 12px;
		height: var(--bar-h);
		padding: 0 24px 0 32px;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--canvas) 86%, transparent);
		backdrop-filter: blur(10px);
	}
	.icon-btn.menu,
	.brand {
		display: none;
	}
	.brand {
		align-items: center;
		gap: 9px;
		font-size: 16px;
		font-weight: 600;
	}

	.crumbs {
		display: flex;
		align-items: center;
		gap: 6px;
		flex: 1;
		min-width: 0;
		font-size: 14px;
		white-space: nowrap;
	}
	.crumbs a {
		color: var(--muted);
	}
	.crumbs a:hover {
		color: var(--text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.here {
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 550;
		color: var(--text);
	}
	.crumbs svg {
		flex: none;
		width: 13px;
		height: 13px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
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
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--muted);
		cursor: pointer;
		transition:
			background 0.12s ease,
			color 0.12s ease;
	}
	.icon-btn:hover {
		background: var(--hover);
		color: var(--text);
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
	.star.on {
		color: #d4a017;
	}
	.star.on svg {
		fill: currentColor;
	}
	.icon-btn.done {
		color: var(--accent-ink, var(--text));
	}
	.report {
		padding: 0 10px;
		font-size: 13.5px;
		font-weight: 500;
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

	@media (max-width: 960px) {
		.bar {
			gap: 6px;
			height: var(--bar-h);
			padding: 0 10px 0 8px;
		}
		.icon-btn.menu {
			display: inline-flex;
			width: 40px;
			height: 40px;
		}
		.brand {
			display: flex;
		}
		.crumbs {
			visibility: hidden;
		}
		.search {
			display: inline-flex;
			width: 36px;
			margin: 0;
			padding: 0;
			justify-content: center;
			border: 0;
			background: transparent;
			color: var(--muted);
		}
		.search-text,
		kbd,
		.report-text,
		.sep {
			display: none;
		}
		.report {
			padding: 0;
		}
	}
</style>
