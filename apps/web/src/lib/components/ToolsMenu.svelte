<script lang="ts">
	import { categories, getTool, tools, type ToolMeta } from '@concat/core';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import ToolIcon from './ToolIcon.svelte';
	import { prefs } from '#lib/prefs.svelte.js';
	import { categoryBlurb, categoryGlyph } from '#lib/site.js';

	let { id, onnavigate }: { id: string; onnavigate?: () => void } = $props();


	const groups = categories
		.map((c) => ({ ...c, items: tools.filter((t) => t.category === c.id) }))
		.filter((g) => g.items.length > 0);
	const readyCount = tools.filter((t) => t.status === 'ready').length;

	const currentSlug = $derived(page.params.slug);
	const currentCategory = $derived(currentSlug ? getTool(currentSlug)?.category : page.params.id);

	let picked = $state<string>();
	// On narrow screens the panel shows either the category list or one category's tools.
	let drilled = $state(false);
	const active = $derived(groups.find((g) => g.id === (picked ?? currentCategory)) ?? groups[0]);

	const bySlug = (slugs: string[]) => slugs.map((s) => getTool(s)).filter((t): t is ToolMeta => !!t && t.status === 'ready');
	const favorites = $derived(bySlug(prefs.favorites));
	const recent = $derived(bySlug(prefs.recent).filter((t) => !prefs.favorites.includes(t.slug)).slice(0, 4));

	// A short delay keeps a diagonal mouse move from the list to the tools from
	// switching the category on every row it crosses.
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	function hover(cat: string) {
		clearTimeout(hoverTimer);
		hoverTimer = setTimeout(() => (picked = cat), 90);
	}
	function leave() {
		clearTimeout(hoverTimer);
	}
	let grid = $state<HTMLUListElement>();

	function choose(cat: string, e: MouseEvent) {
		clearTimeout(hoverTimer);
		picked = cat;
		drilled = true;
		// Opened with Enter or Space: take the keyboard straight to that category's tools.
		if (e.detail === 0) tick().then(() => grid?.querySelector('a')?.focus());
	}

	function onclick(e: MouseEvent) {
		if ((e.target as Element).closest('a')) onnavigate?.();
	}

	const toolHref = (slug: string) => resolve('/tools/[slug]', { slug }) + '/';
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="menu" {id} class:drilled {onclick}>
	{#if favorites.length || recent.length}
		<div class="quick">
			{#if favorites.length}
				<h2 class="label">Favorites</h2>
				<ul class="chips">
					{#each favorites as tool (tool.slug)}
						<li><a class="chip" href={toolHref(tool.slug)}>{tool.name}</a></li>
					{/each}
				</ul>
			{/if}
			{#if recent.length}
				<h2 class="label">Recent</h2>
				<ul class="chips">
					{#each recent as tool (tool.slug)}
						<li><a class="chip" href={toolHref(tool.slug)}>{tool.name}</a></li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}

	<div class="body">
		<div class="rail">
			<ul aria-label="Categories">
				{#each groups as g (g.id)}
					<li>
						<button
							type="button"
							class="cat"
							class:on={g.id === active.id}
							aria-pressed={g.id === active.id}
							onpointerenter={(e) => e.pointerType === 'mouse' && hover(g.id)}
							onpointerleave={leave}
							onclick={(e) => choose(g.id, e)}
						>
							<ToolIcon slug={categoryGlyph[g.id] ?? 'overview'} category={g.id} size="sm" />
							<span class="cat-name">{g.name}</span>
							{#if g.id === currentCategory}<span class="here" title="The open tool is in this category"></span>{/if}
							<span class="count">{g.items.length}</span>
							<svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 4l4 4-4 4" /></svg>
						</button>
					</li>
				{/each}
			</ul>
		</div>

		<div class="tools">
			<button type="button" class="back" onclick={() => (drilled = false)}>
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 4 6 8l4 4" /></svg>
				Categories
			</button>
			<div class="tools-head">
				<div>
					<h2>{active.name}</h2>
					<p>{categoryBlurb[active.id]}</p>
				</div>
				<a class="open" href={resolve('/category/[id]', { id: active.id }) + '/'}>
					Open category
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
				</a>
			</div>
			<ul class="grid" bind:this={grid}>
				{#each active.items as tool (tool.slug)}
					{@const current = currentSlug === tool.slug}
					{@const planned = tool.status === 'planned'}
					<li>
						<a class="tool" class:current class:planned href={toolHref(tool.slug)} aria-current={current ? 'page' : undefined}>
							<ToolIcon slug={tool.slug} category={tool.category} size="sm" dim={planned} />
							<span class="tool-name">{tool.name}</span>
							{#if planned}<span class="soon">Soon</span>{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	</div>

	<footer class="foot">
		<p class="local">
			<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.8l5 2v4c0 3-2.2 5.3-5 6.4-2.8-1.1-5-3.4-5-6.4v-4z" /><path d="M5.8 8l1.6 1.6 2.8-3" /></svg>
			Everything runs in this tab. Nothing you paste leaves your browser.
		</p>
		<a class="all" href={resolve('/')}>Browse all {readyCount} tools</a>
	</footer>
</div>

<style>
	.menu {
		--menu-hover: var(--hover-soft);
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		max-height: calc(100dvh - var(--bar-h));
		overflow-y: auto;
		border-bottom: 1px solid var(--line);
		background: var(--card);
		box-shadow: 0 24px 48px rgb(0 0 0 / 0.08);
		animation: drop 0.16s ease;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.menu {
			animation: none;
		}
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	h2 {
		margin: 0;
	}
	.label {
		padding: 2px 10px 8px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.02em;
		color: var(--faint);
	}

	.quick,
	.back,
	.go {
		display: none;
	}

	.body {
		display: flex;
		gap: 28px;
		max-width: calc(var(--page-w) + 48px);
		margin: 0 auto;
		padding: 20px 24px;
	}
	.rail {
		flex: none;
		width: 250px;
		padding-right: 20px;
		border-right: 1px solid var(--line);
	}
	.rail li + li {
		margin-top: 2px;
	}
	.cat {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		height: 44px;
		padding: 0 10px 0 7px;
		border: 0;
		border-radius: var(--radius);
		background: none;
		font: inherit;
		font-size: 14px;
		color: var(--text);
		text-align: left;
		cursor: pointer;
		transition: background 0.12s ease;
	}
	.cat:hover {
		background: var(--menu-hover);
	}
	.cat.on {
		background: var(--menu-hover);
		font-weight: 600;
	}
	.cat-name {
		flex: 1;
		min-width: 0;
	}
	.here {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--text);
	}
	.count {
		font-size: 12px;
		color: var(--faint);
	}
	.go {
		flex: none;
		width: 15px;
		height: 15px;
		fill: none;
		stroke: var(--faint);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.tools {
		flex: 1;
		min-width: 0;
	}
	.tools-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 16px;
		padding: 2px 10px 12px;
	}
	.tools-head h2 {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.4;
	}
	.tools-head p {
		margin: 2px 0 0;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--muted);
	}
	.open {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		flex: none;
		font-size: 13.5px;
		font-weight: 500;
		color: var(--muted);
		white-space: nowrap;
	}
	.open:hover {
		color: var(--text);
	}
	.open svg,
	.back svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 2px 8px;
	}
	/* Icons a step up from the shared "sm" size (26px tile, 15px glyph). */
	.cat :global(.tile),
	.tool :global(.tile) {
		width: 30px;
		height: 30px;
		border-radius: 8px;
	}
	.cat :global(.tile svg),
	.tool :global(.tile svg) {
		width: 17px;
		height: 17px;
	}
	.tool {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 46px;
		padding: 0 10px;
		border-radius: var(--radius);
		font-size: 14px;
		color: var(--text);
		transition: background 0.12s ease;
	}
	.tool:hover {
		background: var(--menu-hover);
	}
	.tool.current {
		background: var(--menu-hover);
		font-weight: 600;
	}
	.tool.planned {
		color: var(--muted);
	}
	.tool-name {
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
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		max-width: calc(var(--page-w) + 48px);
		margin: 0 auto;
		padding: 12px 34px 14px;
		border-top: 1px solid var(--line);
		font-size: 13px;
	}
	.local {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		color: var(--muted);
	}
	.local svg {
		flex: none;
		width: 16px;
		height: 16px;
		fill: none;
		stroke: var(--accent);
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.all {
		flex: none;
		font-weight: 500;
		color: var(--muted);
	}
	.all:hover {
		color: var(--text);
	}

	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 960px) {
		.menu {
			height: calc(100dvh - var(--bar-h));
			max-height: none;
			border-bottom: 0;
			background: var(--canvas);
			box-shadow: none;
		}
		.quick {
			display: block;
			padding: 16px 16px 4px;
		}
		.quick .label {
			padding: 0 2px 8px;
		}
		.chips {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
			padding-bottom: 14px;
		}
		.chip {
			display: inline-flex;
			align-items: center;
			height: 36px;
			padding: 0 14px;
			border: 1px solid var(--line);
			border-radius: 999px;
			background: var(--card);
			font-size: 14px;
		}
		.body {
			display: block;
			padding: 8px 12px 16px;
		}
		.rail {
			width: auto;
			padding: 0;
			border: 0;
		}
		.drilled .rail {
			display: none;
		}
		.tools {
			display: none;
		}
		.drilled .tools {
			display: block;
		}
		.cat {
			height: 48px;
			font-size: 15px;
		}
		.cat.on {
			background: none;
			font-weight: 500;
		}
		.go {
			display: block;
		}
		.back {
			display: inline-flex;
			align-items: center;
			gap: 6px;
			height: 44px;
			margin-bottom: 4px;
			padding: 0 10px 0 6px;
			border: 0;
			border-radius: var(--radius);
			background: none;
			font: inherit;
			font-size: 14px;
			font-weight: 500;
			color: var(--muted);
			cursor: pointer;
		}
		.tools-head {
			flex-direction: column;
			gap: 6px;
		}
		.grid {
			grid-template-columns: 1fr;
		}
		.tool {
			height: 46px;
			font-size: 15px;
		}
		.foot {
			flex-direction: column;
			align-items: flex-start;
			gap: 8px;
			padding: 14px 22px 24px;
		}
	}
</style>
