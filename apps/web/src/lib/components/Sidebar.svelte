<script lang="ts">
	import { categories, getTool, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { afterNavigate } from '$app/navigation';
	import ToolIcon from './ToolIcon.svelte';
	import BrandMark from './BrandMark.svelte';
	import { prefs } from '#lib/prefs.svelte.js';

	let {
		onnavigate,
		onhide,
		onexpand
	}: { onnavigate?: () => void; onhide?: () => void; onexpand?: () => void } = $props();

	const categoryGlyph: Record<string, string> = {
		text: 'case-converter',
		encoding: 'base64',
		number: 'base-converter',
		hash: 'sha',
		cipher: 'caesar',
		generator: 'fake-data',
		web: 'meta-tags',
		image: 'exif',
		files: 'archive',
		code: 'qr-code'
	};

	function expandTo(category?: string) {
		if (category) toggled = { ...toggled, [category]: true };
		onexpand?.();
		if (category)
			requestAnimationFrame(() => document.getElementById(`nav-${category}`)?.closest('section')?.scrollIntoView({ block: 'nearest' }));
	}

	const favorites = $derived(prefs.favorites.map((s) => getTool(s)).filter((t) => !!t && t.status === 'ready'));
	const groups = $derived(
		categories
			.map((c) => ({ ...c, items: tools.filter((t) => t.category === c.id) }))
			.filter((g) => g.items.length > 0)
	);

	const onOverview = $derived(page.route.id === '/');
	const currentCategory = $derived(page.params.slug ? getTool(page.params.slug)?.category : undefined);

	let toggled = $state<Record<string, boolean>>({});
	afterNavigate(() => (toggled = {}));

	const isOpen = (id: string) => toggled[id] ?? id === currentCategory;
	const toggle = (id: string) => (toggled[id] = !isOpen(id));

</script>

<nav class="sidebar" aria-label="Tools">
	{#if onexpand}
		<div class="rail">
			<a class="rail-brand" href={resolve('/')} aria-label="concat, all tools" title="All tools">
				<BrandMark />
			</a>
			<button type="button" class="btn quiet rail-btn" aria-label="Show panel" title="Show panel" onclick={() => expandTo()}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M6 2.5v11M9 6.5 10.5 8 9 9.5" /></svg>
			</button>
			<span class="rail-line"></span>
			<div class="rail-scroll">
				<a class="rail-item" href={resolve('/')} class:active={onOverview} aria-label="All tools" title="All tools">
					<ToolIcon slug="overview" size="sm" />
				</a>
				{#each categories as c (c.id)}
					<button
						type="button"
						class="rail-item"
						class:active={c.id === currentCategory}
						aria-label={c.name}
						title={c.name}
						onclick={() => expandTo(c.id)}
					>
						<ToolIcon slug={categoryGlyph[c.id] ?? 'overview'} category={c.id} size="sm" />
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div class="top">
		<a class="brand" href={resolve('/')} onclick={onnavigate}>
			<BrandMark />
			<span class="brand-name">concat</span>
		</a>
		{#if onhide}
			<button type="button" class="btn quiet panel-toggle" aria-label="Hide panel" title="Hide panel" onclick={onhide}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M6 2.5v11M10.5 6.5 9 8l1.5 1.5" /></svg>
			</button>
		{/if}
	</div>

	<div class="scroll">
		<a class="item home" href={resolve('/')} class:active={onOverview} aria-current={onOverview ? 'page' : undefined} onclick={onnavigate}>
				<ToolIcon slug="overview" size="sm" />
				<span class="label">All tools</span>
			</a>
			{#if favorites.length}
				<section class="favs" aria-labelledby="nav-favs">
					<h2 class="favs-title" id="nav-favs">Favorites</h2>
					<ul>
						{#each favorites as tool (tool!.slug)}
							{@const active = page.params.slug === tool!.slug}
							<li>
								<a
									class="item"
									href={resolve('/tools/[slug]', { slug: tool!.slug }) + '/'}
									class:active
									aria-current={active ? 'page' : undefined}
									onclick={onnavigate}
								>
									<ToolIcon slug={tool!.slug} category={tool!.category} size="sm" />
									<span class="label">{tool!.name}</span>
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

		{#each groups as group (group.id)}
			{@const open = isOpen(group.id)}
			{@const holdsCurrent = group.id === currentCategory}
			<section class:open>
				<h2>
					<button
						type="button"
						class="group-toggle"
						aria-expanded={open}
						aria-controls="nav-{group.id}"
						onclick={() => toggle(group.id)}
					>
						<span class="group-name">{group.name}</span>
						{#if holdsCurrent && !open}<span class="here" title="The open tool is in this group"></span>{/if}
						<span class="group-count">{group.items.length}</span>
						<svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
					</button>
				</h2>
				<div class="collapse" id="nav-{group.id}" inert={!open}>
					<ul>
						{#each group.items as tool (tool.slug)}
							{@const active = page.params.slug === tool.slug}
							{@const planned = tool.status === 'planned'}
							<li>
								<a
									class="item"
									href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}
									class:active
									class:planned
									aria-current={active ? 'page' : undefined}
									onclick={onnavigate}
								>
									<ToolIcon slug={tool.slug} category={tool.category} size="sm" dim={planned} />
									<span class="label">{tool.name}</span>
									{#if planned}<span class="soon">Soon</span>{/if}
								</a>
							</li>
						{/each}
					</ul>
				</div>
			</section>
		{/each}
	</div>

	<footer class="foot">
		<p class="local">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l5 2v4c0 3-2.2 5.3-5 6.4-2.8-1.1-5-3.4-5-6.4v-4z" /><path d="M5.8 8l1.6 1.6 2.8-3" /></svg>
			Everything runs in this tab. Nothing you paste leaves your browser.
		</p>
	</footer>
</nav>

<style>
	.sidebar {
		display: flex;
		flex-direction: column;
		height: 100%;
		background: var(--aside);
		border-right: 1px solid var(--line);
	}

	.rail {
		display: none;
	}
	@media (min-width: 961px) {
		:global(html[data-sidebar='closed']) .sidebar > :not(.rail) {
			display: none;
		}
		:global(html[data-sidebar='closed']) .rail {
			display: flex;
		}
	}
	.rail {
		flex-direction: column;
		align-items: center;
		gap: 4px;
		height: 100%;
		padding: 20px 0 16px;
	}
	.rail-brand {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		margin-bottom: 8px;
	}
	.rail-btn {
		width: 40px;
		height: 36px;
		padding: 0;
	}
	.rail-btn svg {
		width: 17px;
		height: 17px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.rail-line {
		flex: none;
		width: 28px;
		height: 1px;
		margin: 8px 0;
		background: var(--line);
	}
	.rail-scroll {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		flex: 1;
		width: 100%;
		overflow-y: auto;
		scrollbar-width: none;
	}
	.rail-item {
		display: grid;
		flex: none;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: var(--radius);
		background: none;
		cursor: pointer;
		transition: background 0.12s ease;
	}
	.rail-item:hover {
		background: var(--hover);
	}
	.rail-item.active {
		background: var(--card);
		box-shadow: 0 0 0 1px var(--line);
	}
	.rail-scroll > .rail-item:first-child {
		margin-bottom: 6px;
	}

	.top {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: none;
		padding: 24px 14px 20px 24px;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 11px;
		min-width: 0;
	}
	.panel-toggle {
		width: 34px;
		padding: 0;
		margin-left: auto;
	}
	.panel-toggle svg {
		width: 17px;
		height: 17px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.brand-name {
		font-size: 17px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.scroll {
		flex: 1;
		overflow-y: auto;
		padding: 0 12px 32px;
		scrollbar-color: transparent transparent;
	}
	.scroll:hover,
	.scroll:focus-within {
		scrollbar-color: var(--line-strong) transparent;
	}
	.scroll::-webkit-scrollbar-thumb {
		background-color: transparent;
	}
	.scroll:hover::-webkit-scrollbar-thumb,
	.scroll:focus-within::-webkit-scrollbar-thumb {
		background-color: var(--line-strong);
	}
	.scroll::-webkit-scrollbar-thumb:hover {
		background-color: var(--faint);
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.home {
		margin-bottom: 12px;
	}
	.favs {
		margin: -4px 0 14px;
		padding-bottom: 12px;
		border-bottom: 1px solid var(--line);
	}
	.favs-title {
		margin: 0;
		padding: 6px 12px 6px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.02em;
		color: var(--faint);
	}
	section + section {
		margin-top: 2px;
	}
	h2 {
		margin: 0;
	}
	.group-toggle {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		height: 36px;
		padding: 0 10px 0 12px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		font-size: 13px;
		font-weight: 500;
		color: var(--muted);
		text-align: left;
		cursor: pointer;
		transition:
			background 0.12s ease,
			color 0.12s ease;
	}
	.group-toggle:hover {
		background: var(--hover);
		color: var(--text);
	}
	.open .group-toggle {
		color: var(--text);
	}
	.group-name {
		flex: 1;
		min-width: 0;
	}
	.here {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--text);
	}
	.group-count {
		min-width: 20px;
		padding: 0 6px;
		border-radius: 999px;
		background: var(--hover);
		font-size: 11.5px;
		line-height: 18px;
		text-align: center;
		color: var(--faint);
		font-variant-numeric: tabular-nums;
	}
	.group-toggle:hover .group-count {
		background: var(--card);
	}
	.chevron {
		flex: none;
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: transform 0.18s ease;
	}
	.open .chevron {
		transform: rotate(90deg);
	}

	.collapse {
		display: grid;
		grid-template-rows: 0fr;
		transition: grid-template-rows 0.2s ease;
	}
	.open .collapse {
		grid-template-rows: 1fr;
	}
	.collapse > ul {
		min-height: 0;
		overflow: hidden;
	}
	.open .collapse > ul {
		padding: 2px 1px 10px;
	}
	li + li {
		margin-top: 1px;
	}

	.item {
		display: flex;
		align-items: center;
		gap: 11px;
		height: 40px;
		padding: 0 10px 0 7px;
		border-radius: var(--radius);
		font-size: 14.5px;
		color: var(--text);
		transition: background 0.12s ease;
	}
	.item:hover {
		background: var(--hover);
	}
	.item.active {
		background: var(--card);
		box-shadow: 0 0 0 1px var(--line);
		font-weight: 550;
	}
	.item.planned {
		color: var(--muted);
	}
	.label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.soon {
		font-size: 12px;
		color: var(--faint);
	}

	.foot {
		display: flex;
		flex-direction: column;
		gap: 14px;
		flex: none;
		padding: 16px 16px 20px;
		border-top: 1px solid var(--line);
	}
	.local {
		display: flex;
		gap: 9px;
		margin: 0;
		padding: 0 4px;
		font-size: 13px;
		line-height: 1.5;
		color: var(--muted);
	}
	.local svg {
		flex: none;
		width: 16px;
		height: 16px;
		margin-top: 2px;
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	@media (max-width: 960px) {
		.item {
			height: 44px;
		}
	}
</style>
