<script lang="ts">
	import { untrack } from 'svelte';
	import { categories, tools } from '@concat/core';
	import { resolve } from '$app/paths';
	import ToolIcon from '#lib/components/ToolIcon.svelte';
	import Seo from '#lib/components/Seo.svelte';
	import { absolute, relatedTools, toolDescription, toolJsonLd, toolPath, toolTitle } from '#lib/site.js';
	import { prefs } from '#lib/prefs.svelte.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const tool = $derived(data.tool);
	const category = $derived(categories.find((c) => c.id === tool.category));
	const Tool = $derived(data.component);
	const ready = tools.filter((t) => t.status === 'ready');
	const related = $derived(relatedTools(tool, tools));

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

<header class="page-head head">
	<ToolIcon slug={tool.slug} category={tool.category} size="lg" dim={!Tool} />
	<div>
		<h1>{tool.name}</h1>
		<p class="lede">{tool.description}</p>
	</div>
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

{#if related.length}
	<section class="related" aria-labelledby="related-title">
		<h2 id="related-title">Related tools</h2>
		<ul>
			{#each related as t (t.slug)}
				<li>
					<a href={resolve('/tools/[slug]', { slug: t.slug }) + '/'}>
						<ToolIcon slug={t.slug} category={t.category} size="sm" />
						<span>
							<strong>{t.name}</strong>
							<small>{t.description}</small>
						</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

{/if}

<style>
	.moved {
		font-size: 16px;
	}
	.related {
		margin-top: 48px;
	}
	.related h2 {
		margin: 0 0 14px;
		font-size: 17px;
		font-weight: 600;
	}
	.related ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: 10px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.related a {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		height: 100%;
		padding: 14px 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--card);
		color: inherit;
	}
	.related a:hover {
		background: var(--hover);
	}
	.related span {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
	}
	.related strong {
		font-size: 14.5px;
		font-weight: 600;
	}
	.related small {
		font-size: 13px;
		line-height: 1.45;
		color: var(--muted);
	}
	.head {
		display: flex;
		align-items: flex-start;
		gap: 22px;
	}
	.head h1 {
		margin-top: 2px;
	}
	.head .lede {
		margin-top: 8px;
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
		background: var(--hover);
	}

	@media (max-width: 640px) {
		.head {
			flex-direction: column;
			gap: 16px;
		}
		.empty {
			padding: 24px 20px;
		}
	}
</style>
