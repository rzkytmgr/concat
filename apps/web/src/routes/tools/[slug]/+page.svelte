<script lang="ts">
	import { untrack } from 'svelte';
	import { categories, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import Dropdown from '#lib/components/Dropdown.svelte';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import ToolGrid from '#lib/components/ToolGrid.svelte';
	import PageCrumbs from '#lib/components/PageCrumbs.svelte';
	import ToolActions from '#lib/components/ToolActions.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, relatedTools, toolDescription, toolJsonLd, toolPath, toolTitle, workspaceTools } from '#lib/site.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const tool = $derived(data.tool);
	// Editor-style tools get a one-line intro and full-height panels (see workspaceTools).
	const workspace = $derived(workspaceTools.has(tool.slug));
	const category = $derived(categories.find((c) => c.id === tool.category));
	const Tool = $derived(data.component);
	const ready = tools.filter((t) => t.status === 'ready');
	// Four, so the related cards fill one row of the grid on desktop.
	const related = $derived(relatedTools(tool, tools, 4));
	const siblings = $derived(
		tools.filter((t) => t.category === tool.category && t.status === 'ready').map((t) => ({ value: t.slug, label: t.name }))
	);
	const categoryHref = $derived(category ? resolve('/category/[id]', { id: category.id }) + '/' : resolve('/'));

	function switchTo(slug: string) {
		if (slug !== tool.slug) goto(resolve('/tools/[slug]', { slug }) + '/');
	}

	$effect(() => {
		const slug = tool.slug;
		if (tool.status === 'ready') untrack(() => prefs.visit(slug));
	});
</script>

<svelte:head>
	{#if data.movedTo}
		<title>{tool.name} has moved</title>
		<meta name="robots" content="noindex, follow" />
		<link rel="canonical" href={absolute(toolPath(tool.slug))} />
		<meta http-equiv="refresh" content="0;url={resolve('/tools/[slug]', { slug: tool.slug })}/" />
	{/if}
</svelte:head>

{#if data.movedTo}
	<p class="moved">This tool has moved to <a href={resolve('/tools/[slug]', { slug: tool.slug }) + '/'}>{tool.name}</a>.</p>
{:else}
<Seo
	title={toolTitle(tool)}
	description={toolDescription(tool)}
	path={toolPath(tool.slug)}
	jsonLd={toolJsonLd(tool, category?.name ?? '')}
/>

{#snippet extras()}
{#if related.length}
	<section class="related" aria-labelledby="related-title">
		<div class="section-head">
			<h2 id="related-title">Related tools</h2>
			{#if category}
				<a class="card-link" href={categoryHref}>
					All {category.name.toLowerCase()} tools
					<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg>
				</a>
			{/if}
		</div>
		<ToolGrid tools={related} />
	</section>
{/if}

<div class="about">
	<section aria-labelledby="about-title">
		<h2 id="about-title">About this tool</h2>
		<dl class="facts">
			{#if category}
				<div>
					<dt>Category</dt>
					<dd><a href={categoryHref}>{category.name}</a></dd>
				</div>
			{/if}
			<div>
				<dt>Where it runs</dt>
				<dd>{tool.runtime === 'client' ? 'In this browser tab. Nothing you paste is sent anywhere.' : 'On the server.'}</dd>
			</div>
			{#if tool.keywords.length}
				<div>
					<dt>Also known as</dt>
					<dd>{tool.keywords.slice(0, 5).join(', ')}</dd>
				</div>
			{/if}
		</dl>
	</section>
	<section aria-labelledby="keys-title">
		<h2 id="keys-title">Shortcuts</h2>
		<dl class="keys">
			<div><dt>Find a tool</dt><dd><kbd>Ctrl K</kbd></dd></div>
			<div><dt>Search from anywhere</dt><dd><kbd>/</kbd></dd></div>
			<div><dt>Close a menu</dt><dd><kbd>Esc</kbd></dd></div>
		</dl>
	</section>
</div>
{/snippet}
{#snippet switcher()}
	{#if siblings.length > 1}
		<Dropdown
			value={tool.slug}
			options={siblings}
			label="Switch to another {category?.name.toLowerCase() ?? ''} tool"
			align="start"
			onchange={switchTo}
		>
			{#snippet icon()}
				<svg class="switch-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 6l3-3 3 3M5 10l3 3 3-3" /></svg>
			{/snippet}
		</Dropdown>
	{/if}
{/snippet}

{#if workspace && Tool}
	<!-- Workspace tools: one title row, then the tool across the whole window. -->
	<div class="ws-shell" style:--ws-head="52px">
		<header class="ws-head">
			<nav class="ws-crumbs" aria-label="Breadcrumb">
				<a href={resolve('/')}>All tools</a>
				<span aria-hidden="true">/</span>
				{#if category}<a href={categoryHref}>{category.name}</a><span aria-hidden="true">/</span>{/if}
			</nav>
			<div class="ws-title">
				<ToolIcon slug={tool.slug} category={tool.category} size="sm" />
				<h1>{tool.name}</h1>
				{@render switcher()}
			</div>
			<p class="ws-lede" title={tool.description}>{tool.description}</p>
			<div class="ws-actions"><ToolActions slug={tool.slug} /></div>
		</header>
		{#key tool.slug}
			<Tool />
		{/key}
	</div>
	<div class="contained">
		{@render extras()}
	</div>
{:else}
<PageCrumbs
	items={[
		{ label: 'All tools', href: resolve('/') },
		...(category ? [{ label: category.name, href: categoryHref }] : []),
		{ label: tool.name }
	]}
>
	{#snippet after()}{@render switcher()}{/snippet}
	{#if tool.status === 'ready'}<ToolActions slug={tool.slug} />{/if}
</PageCrumbs>

<header class="intro">
	<div class="intro-title">
		<ToolIcon slug={tool.slug} category={tool.category} size="md" dim={!Tool} />
		<h1>{tool.name}</h1>
	</div>
	<p class="lede">{tool.description}</p>
	{#if tool.runtime === 'client'}
		<ul class="badges" aria-label="Privacy">
			<li>Runs in this tab</li>
			<li>Nothing uploaded</li>
		</ul>
	{/if}
</header>

{#if Tool}
	{#key tool.slug}
		<Tool />
	{/key}
{:else}
	<div class="card empty">
		<h2>Not built yet</h2>
		<p>
			{tool.name} is planned for the {category?.name.toLowerCase()} set, but there is no interface for it yet. In the meantime,
			these ones work:
		</p>
		<ul>
			{#each ready as t (t.slug)}
				<li>
					<a href={resolve('/tools/[slug]', { slug: t.slug }) + '/'}>
						<ToolIcon slug={t.slug} category={t.category} size="sm" />
						{t.name}
					</a>
				</li>
			{/each}
		</ul>
	</div>
{/if}

{@render extras()}
{/if}

{/if}

<style>
	.moved {
		font-size: 16px;
	}
	.switch-icon {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	/* Same intro as the category pages, a size down so the tool itself stays near the top. */
	.intro {
		margin: 4px 0 28px;
	}
	.intro-title {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.intro h1 {
		margin: 0;
		font-family: var(--font-hero);
		font-size: clamp(26px, 3.2vw, 34px);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.03em;
		word-spacing: 0.04em;
		color: var(--text);
	}
	.lede {
		max-width: 72ch;
		margin: 12px 0 0;
		font-size: 16px;
		line-height: 1.6;
		color: var(--muted);
	}
	.intro .badges {
		margin-top: 14px;
	}
	/* Workspace tools: a 52px title row (crumbs, name, description, actions) above the tool. */
	.ws-head {
		display: flex;
		align-items: center;
		gap: 12px;
		height: 52px;
		padding: 0 20px;
		border-bottom: 1px solid var(--line);
		background: var(--card);
	}
	.ws-crumbs {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: none;
		font-size: 13.5px;
		color: var(--faint);
	}
	.ws-crumbs a {
		color: var(--muted);
	}
	.ws-crumbs a:hover {
		color: var(--text);
	}
	.ws-title {
		display: flex;
		align-items: center;
		gap: 8px;
		flex: none;
	}
	.ws-title h1 {
		margin: 0;
		font-family: var(--font-hero);
		font-size: 14.5px;
		font-weight: 700;
		letter-spacing: -0.01em;
		color: var(--text);
	}
	/* A notch under the shared "sm" icon (26px tile). */
	.ws-title :global(.tile) {
		width: 22px;
		height: 22px;
		border-radius: 6px;
	}
	.ws-title :global(.tile svg) {
		width: 13px;
		height: 13px;
	}
	/* Small switcher, set a little apart from the name instead of the dropdown's pull-left. */
	.ws-title :global(.trigger.iconic) {
		width: 24px;
		height: 24px;
		margin-left: 6px;
		padding: 0;
		justify-content: center;
	}
	.ws-title :global(.trigger.iconic svg) {
		width: 13px;
		height: 13px;
	}
	.ws-lede {
		flex: 1 1 auto;
		min-width: 0;
		margin: 0 0 0 8px;
		overflow: hidden;
		font-size: 13.5px;
		color: var(--muted);
		white-space: nowrap;
		text-overflow: ellipsis;
	}
	.ws-actions {
		display: flex;
		gap: 8px;
		flex: none;
		margin-left: auto;
	}
	/* Related tools and the about block go back to the reading width. */
	.contained {
		max-width: var(--page-max);
		margin: 0 auto;
		padding: 0 20px 96px;
	}

	/* Small sans headings, as for "All 81 tools" and "Other categories". */
	h2 {
		margin: 0 0 12px;
		font-family: var(--font-sans);
		font-size: 15px;
		font-weight: 600;
		color: var(--muted);
	}
	.related {
		margin-top: 56px;
	}
	.section-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}

	.about {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 300px;
		gap: 48px;
		margin-top: 56px;
		padding-top: 28px;
		border-top: 1px solid var(--line);
	}
	dl {
		margin: 0;
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 20px 32px;
	}
	.facts dt {
		font-size: 12.5px;
		color: var(--faint);
	}
	.facts dd {
		margin: 4px 0 0;
		font-size: 14px;
		line-height: 1.5;
	}
	.facts a {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: var(--line-strong);
		text-underline-offset: 3px;
	}
	.keys div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 4px 0;
		font-size: 14px;
	}
	.keys dd {
		margin: 0;
	}

	.empty {
		max-width: 640px;
		padding: 32px;
	}
	.empty h2 {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
	}
	.empty p {
		margin: 8px 0 0;
		color: var(--muted);
	}
	.empty ul {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		margin: 20px 0 0;
		padding: 0;
		list-style: none;
	}
	.empty a {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		height: 42px;
		padding: 0 16px 0 8px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		font-size: 14.5px;
		font-weight: 500;
	}
	.empty a:hover {
		background: var(--hover-soft);
	}

	@media (max-width: 960px) {
		.about {
			grid-template-columns: minmax(0, 1fr);
			gap: 36px;
		}
	}
	@media (max-width: 960px) {
		.ws-lede {
			display: none;
		}
	}
	@media (max-width: 640px) {
		.ws-crumbs {
			display: none;
		}
	}
	@media (max-width: 640px) {
		.intro {
			margin: 0 0 24px;
		}
		.lede {
			font-size: 15px;
		}
		.facts {
			grid-template-columns: minmax(0, 1fr);
			gap: 14px;
		}
		.related,
		.about {
			margin-top: 44px;
		}
		.empty {
			padding: 24px 20px;
		}
	}
</style>
